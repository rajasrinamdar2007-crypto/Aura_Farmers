"""Gemini-based Marathi/Hindi to English translation backend.

Uses the ``google-genai`` SDK with ``gemini-2.5-flash`` (overridable via the
``GEMINI_MODEL`` environment variable). Translation is batched with
rate-limit safety (configurable delay between calls, exponential backoff on
HTTP 429 / rate-limit errors) so free-tier RPM/TPM limits are respected.

Supports multiple API keys via ``GEMINI_API_KEY``, ``GEMINI_API_KEY2``, etc.
When the active key exhausts its quota, the translator automatically falls
back to the next available key.
"""

from __future__ import annotations

import logging
import os
import re
import time
from dataclasses import dataclass

from dotenv import load_dotenv

# Shell-exported vars take precedence, then .env (cwd or repo root).
load_dotenv(".env", override=False)
load_dotenv("../.env", override=False)

LOGGER = logging.getLogger("parser.translator")

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

DEFAULT_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
MAX_BATCH_CHARS: int = 4000
MAX_BATCH_BLOCKS: int = 8
DEFAULT_API_DELAY: float = 4.0
DEFAULT_MAX_RETRIES: int = 5


def _load_api_keys() -> list[str]:
    """Load all configured Gemini API keys in priority order.

    Reads ``GEMINI_API_KEY``, ``GEMINI_API_KEY2``, ``GEMINI_API_KEY3``, … until
    no more keys are found. Skips missing keys so a higher-numbered key can
    still be loaded if a lower-numbered one is absent.
    """
    keys: list[str] = []
    idx = 1
    while idx <= 10:  # safety cap to avoid infinite loop
        env_name = "GEMINI_API_KEY" if idx == 1 else f"GEMINI_API_KEY{idx}"
        key = os.getenv(env_name)
        if key:
            keys.append(key)
        idx += 1
    return keys


def _load_models() -> list[str]:
    """Load per-key model overrides, falling back to GEMINI_MODEL or default."""
    keys = _load_api_keys()
    models: list[str] = []
    for i in range(len(keys)):
        env_name = "GEMINI_MODEL" if i == 0 else f"GEMINI_MODEL{i + 1}"
        models.append(os.getenv(env_name, DEFAULT_MODEL))
    return models


# ---------------------------------------------------------------------------
# System instruction
# ---------------------------------------------------------------------------

SYSTEM_INSTRUCTION: str = (
    "You are a professional agricultural translator. "
    "Translate Marathi/Hindi agricultural prose and table headers into clear, "
    "accurate, publication-grade English. "
    "Do not summarize, omit facts, or output romanized Marathi words when an "
    "English agricultural term exists. "
    "Strictly preserve all Markdown table pipes (| ... |), page markers "
    "([Page X]), numbers, units (q/ha, kg/ha, ml/L, ppm, %), dates, variety "
    "names (e.g., Phule Muktai, DHBH-21075), and scientific/chemical names. "
    "Output only the translated text, with no additional commentary, no "
    "markdown code fences, and no preamble."
)


# ---------------------------------------------------------------------------
# Result
# ---------------------------------------------------------------------------

@dataclass
class TranslationResult:
    """Outcome of a translation call."""

    text: str
    engine: str
    notes: str = ""


# ---------------------------------------------------------------------------
# Translator
# ---------------------------------------------------------------------------

class Translator:
    """Gemini-backed translator with batching, rate-limit safety and key fallback."""

    def __init__(
        self,
        *,
        enabled: bool = True,
        backend: str = "gemini",
        model: str | None = None,
        api_delay: float = DEFAULT_API_DELAY,
        max_retries: int = DEFAULT_MAX_RETRIES,
    ) -> None:
        self.enabled = enabled
        self.backend = backend
        self.api_delay = api_delay
        self.max_retries = max_retries
        self._keys = _load_api_keys()
        self._models = _load_models()
        self._key_index = 0
        self._client = None
        if enabled:
            if not self._keys:
                raise RuntimeError(
                    "No GEMINI_API_KEY* found. Add it to your .env file "
                    "or export it in your environment."
                )
            self._init_client()
            LOGGER.info(
                "Gemini translator initialized (model=%s, keys=%d)",
                self.model,
                len(self._keys),
            )

    # -- key management ------------------------------------------------------

    @property
    def model(self) -> str:
        return self._models[self._key_index]

    def _init_client(self) -> None:
        try:
            from google import genai  # noqa: F401
            import google.genai.types as _genai_types  # noqa: F401
        except ImportError as exc:
            raise ImportError(
                "google-genai is required for translation. "
                "Install it with: pip install google-genai python-dotenv"
            ) from exc

        from google import genai

        self._client = genai.Client(api_key=self._keys[self._key_index])
        LOGGER.info(
            "Gemini client initialized with key %d/%d (model=%s)",
            self._key_index + 1,
            len(self._keys),
            self.model,
        )

    def _switch_key(self) -> bool:
        """Switch to the next available API key. Returns True if a switch occurred."""
        if self._key_index + 1 < len(self._keys):
            self._key_index += 1
            self._init_client()
            LOGGER.warning(
                "Switched to Gemini API key %d/%d (model=%s)",
                self._key_index + 1,
                len(self._keys),
                self.model,
            )
            return True
        LOGGER.error("No more Gemini API keys to fall back to.")
        return False

    # -- block splitting -----------------------------------------------------

    @staticmethod
    def _split_blocks(text: str) -> list[str]:
        """Split markdown into atomic translatable blocks.

        Headings, tables (kept whole), fenced code blocks, and paragraphs are
        treated as atomic units so we never slice a table in half.
        """
        lines = text.split("\n")
        blocks: list[str] = []
        buf: list[str] = []
        in_table = False
        in_fence = False

        def flush() -> None:
            nonlocal buf
            if buf:
                block = "\n".join(buf).strip()
                if block:
                    blocks.append(block)
                buf = []

        for line in lines:
            is_table = bool(re.match(r"^\s*\|.*\|\s*$", line))
            is_fence = bool(re.match(r"^\s*```", line))

            if is_fence:
                in_fence = not in_fence

            if is_table and not in_fence:
                if in_table:
                    buf.append(line)
                else:
                    flush()
                    in_table = True
                    buf.append(line)
            elif in_table and not is_table and not in_fence:
                flush()
                in_table = False
                if line.strip():
                    buf.append(line)
            else:
                if in_table:
                    flush()
                    in_table = False
                if not line.strip():
                    flush()
                else:
                    buf.append(line)

        flush()
        return blocks

    @staticmethod
    def _make_batches(blocks: list[str]) -> list[str]:
        """Group blocks into batches respecting char/block limits."""
        batches: list[str] = []
        current: list[str] = []
        current_len = 0

        for block in blocks:
            block_len = len(block)
            would_exceed_chars = current and (current_len + block_len) > MAX_BATCH_CHARS
            would_exceed_blocks = len(current) >= MAX_BATCH_BLOCKS

            if would_exceed_chars or would_exceed_blocks:
                if current:
                    batches.append("\n\n".join(current))
                current = [block]
                current_len = block_len
            else:
                current.append(block)
                current_len += block_len

        if current:
            batches.append("\n\n".join(current))

        return batches

    # -- API call with retry -------------------------------------------------

    def _translate_batch(self, batch_text: str) -> str:
        from google import genai
        import google.genai.types as genai_types

        last_exc: Exception | None = None
        for attempt in range(self.max_retries):
            try:
                response = self._client.models.generate_content(
                    model=self.model,
                    contents=batch_text,
                    config=genai_types.GenerateContentConfig(
                        system_instruction=SYSTEM_INSTRUCTION,
                        temperature=0.1,
                    ),
                )
                return response.text or ""
            except Exception as exc:  # noqa: BLE001
                last_exc = exc
                msg = str(exc).lower()
                is_rate_limit = (
                    "429" in msg or "503" in msg or "rate" in msg or "quota" in msg or "resource exhausted" in msg or
                    "high demand" in msg or "unavailable" in msg
                )
                if is_rate_limit and attempt < self.max_retries - 1:
                    # Try switching keys on quota exhaustion before retrying
                    if ("quota" in msg or "resource exhausted" in msg) and self._switch_key():
                        continue
                    wait = self.api_delay * (2 ** attempt)
                    LOGGER.warning(
                        "Gemini rate-limited (attempt %s/%s), retrying in %.1fs",
                        attempt + 1,
                        self.max_retries,
                        wait,
                    )
                    time.sleep(wait)
                else:
                    # On final attempt, try key switch if we haven't exhausted keys
                    if ("quota" in msg or "resource exhausted" in msg) and self._switch_key():
                        continue
                    raise

        if last_exc is not None:
            raise last_exc
        return ""

    # -- public API ----------------------------------------------------------

    def translate_markdown(self, text: str) -> TranslationResult:
        """Translate markdown text to English, preserving structure."""
        if not self.enabled or not text or not text.strip():
            return TranslationResult(text=text or "", engine="passthrough", notes="disabled")

        if self.backend != "gemini":
            return TranslationResult(text=text, engine=self.backend, notes="unsupported backend")

        blocks = self._split_blocks(text)
        batches = self._make_batches(blocks)

        translated_parts: list[str] = []
        for idx, batch in enumerate(batches):
            translated = self._translate_batch(batch)
            translated_parts.append(translated)
            if idx < len(batches) - 1:
                time.sleep(self.api_delay)

        result_text = "\n\n".join(translated_parts).strip()
        return TranslationResult(
            text=result_text,
            engine=self.backend,
            notes=f"model={self.model} batches={len(batches)} key={self._key_index + 1}",
        )


def glossary_translate(text: str) -> str:
    """Passthrough kept for API compatibility; returns text unchanged."""
    return text
