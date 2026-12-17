"""Structure-aware Markdown chunker with table-safe boundaries and provenance metadata."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
import hashlib
import re
from typing import Any

from parser import config

_HEADING_RE = re.compile(r"^(#{1,3})\s+(.+?)\s*$")
_TABLE_LINE_RE = re.compile(r"^\s*\|.*\|\s*$")
_FENCE_RE = re.compile(r"^\s*```")


@dataclass(slots=True)
class DocumentMetadata:
    """Provenance metadata attached to every chunk."""

    source_title: str
    source_url: str | None
    region: str | None
    doc_type: str | None
    published_date: str | None
    last_verified_date: str
    sha256_hash: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "source_title": self.source_title,
            "source_url": self.source_url,
            "region": self.region,
            "doc_type": self.doc_type,
            "published_date": self.published_date,
            "last_verified_date": self.last_verified_date,
            "sha256_hash": self.sha256_hash,
        }


@dataclass(slots=True)
class Chunk:
    """A single retrieval-ready chunk with original + translated text."""

    chunk_id: str
    text: str
    page_numbers: list[int]
    section_heading: str | None
    metadata: dict[str, Any]
    warnings: list[str] = field(default_factory=list)
    text_original: str | None = None
    text_en: str | None = None
    batch_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "chunk_id": self.chunk_id,
            "text": self.text,
            "text_original": self.text_original if self.text_original is not None else "",
            "text_en": self.text_en if self.text_en is not None else "",
            "page_numbers": self.page_numbers,
            "section_heading": self.section_heading,
            "batch_id": self.batch_id,
            "metadata": self.metadata,
        }
        if self.text_original is not None and "original_text" not in payload["metadata"]:
            payload["metadata"]["original_text"] = self.text_original
        if self.warnings:
            payload["metadata"] = {**payload["metadata"], "warnings": self.warnings}
            payload["warnings"] = self.warnings
        return payload


@dataclass(slots=True)
class _Block:
    text: str
    page_numbers: list[int]
    kind: str  # heading | table | paragraph | fence | other
    heading: str | None = None
    heading_level: int | None = None


def _is_table_line(line: str) -> bool:
    return bool(_TABLE_LINE_RE.match(line))


def _is_heading_line(line: str) -> bool:
    return bool(_HEADING_RE.match(line))


def _split_page_into_blocks(page_number: int, text: str) -> list[_Block]:
    """Split a page's markdown into atomic blocks (headings, tables, paragraphs)."""
    lines = (text or "").splitlines()
    blocks: list[_Block] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue

        # Fenced block (we emit these as atomic).
        if _FENCE_RE.match(line):
            buf = [line]
            i += 1
            while i < len(lines):
                buf.append(lines[i])
                if _FENCE_RE.match(lines[i]) and len(buf) > 1:
                    i += 1
                    break
                i += 1
            blocks.append(_Block(text="\n".join(buf).strip(), page_numbers=[page_number], kind="fence"))
            continue

        # Heading.
        m = _HEADING_RE.match(line)
        if m:
            level = len(m.group(1))
            heading = m.group(2).strip()
            blocks.append(
                _Block(
                    text=line.strip(),
                    page_numbers=[page_number],
                    kind="heading",
                    heading=heading,
                    heading_level=level,
                )
            )
            i += 1
            continue

        # Table: consume contiguous table lines.
        if _is_table_line(line):
            buf = [line]
            i += 1
            while i < len(lines) and _is_table_line(lines[i]):
                buf.append(lines[i])
                i += 1
            blocks.append(_Block(text="\n".join(buf).strip(), page_numbers=[page_number], kind="table"))
            continue

        # Paragraph / text: consume until blank line, heading, table, or fence.
        buf = [line]
        i += 1
        while i < len(lines):
            nxt = lines[i]
            if not nxt.strip():
                i += 1
                break
            if _is_heading_line(nxt) or _is_table_line(nxt) or _FENCE_RE.match(nxt):
                break
            buf.append(nxt)
            i += 1
        blocks.append(_Block(text="\n".join(buf).strip(), page_numbers=[page_number], kind="paragraph"))

    return blocks


def _merge_page_numbers(*groups: list[int]) -> list[int]:
    seen: set[int] = set()
    out: list[int] = []
    for group in groups:
        for n in group:
            if n not in seen:
                seen.add(n)
                out.append(n)
    return out


def _chunk_id(source_title: str, index: int, text: str) -> str:
    base = f"{source_title}|{index}|{text[:200]}"
    digest = hashlib.sha256(base.encode("utf-8")).hexdigest()[:12]
    slug = re.sub(r"[^A-Za-z0-9]+", "-", source_title).strip("-").lower()[:40] or "doc"
    return f"{slug}-{index:04d}-{digest}"


def chunk_pages(
    page_texts: list[tuple[int, str]],
    *,
    metadata: DocumentMetadata,
    max_chars: int = config.MAX_CHUNK_CHARS,
    original_page_texts: dict[int, str] | None = None,
    batch_id: str | None = None,
    translation_engine: str | None = None,
) -> list[Chunk]:
    """Chunk cleaned page texts into structure-aware, table-safe chunks.

    Args:
        page_texts: List of (page_number, cleaned_markdown_text) to chunk.
        metadata: Provenance metadata to attach to every chunk.
        max_chars: Soft maximum characters per chunk.
        original_page_texts: Optional map of page_number -> original (pre-translation)
            text. When provided, stored as ``text_original`` on each chunk.
        batch_id: Optional batch identifier attached to every chunk.
        translation_engine: Optional engine label stored in chunk metadata.

    Returns:
        List of Chunk objects ready for JSONL serialization.
    """
    # Flatten pages into atomic blocks.
    blocks: list[_Block] = []
    for page_number, text in page_texts:
        if not text or not text.strip():
            continue
        blocks.extend(_split_page_into_blocks(page_number, text))

    if not blocks:
        return []

    chunks: list[Chunk] = []
    current_parts: list[str] = []
    current_pages: list[int] = []
    current_heading: str | None = None
    current_has_table = False
    current_len = 0

    def flush() -> None:
        nonlocal current_parts, current_pages, current_heading
        nonlocal current_has_table, current_len
        text = "\n\n".join(p for p in current_parts if p.strip()).strip()
        if not text:
            current_parts = []
            current_pages = []
            current_has_table = False
            current_len = 0
            return
        idx = len(chunks) + 1
        pages = _merge_page_numbers(current_pages)
        original = ""
        if original_page_texts:
            original = "\n\n".join(
                f"[Page {pn}]\n{original_page_texts[pn].strip()}"
                for pn in pages
                if pn in original_page_texts and original_page_texts[pn].strip()
            )
        chunk_meta = metadata.to_dict()
        chunk_meta["batch_id"] = batch_id
        if translation_engine:
            chunk_meta["translation_engine"] = translation_engine
        chunks.append(
            Chunk(
                chunk_id=_chunk_id(f"{metadata.source_title}|{batch_id or ''}", idx, text),
                text=text,
                page_numbers=pages,
                section_heading=current_heading,
                metadata=chunk_meta,
                text_en=text,
                text_original=original or None,
                batch_id=batch_id,
            )
        )
        current_parts = []
        current_pages = []
        current_has_table = False
        current_len = 0

    for i, block in enumerate(blocks):
        block_text = block.text.strip()
        if not block_text:
            continue

        # Track section heading.
        if block.kind == "heading":
            # Start a new chunk on headings when current chunk already has content.
            if current_parts:
                flush()
            current_heading = block.heading or current_heading
            current_parts.append(block_text)
            current_pages = _merge_page_numbers(current_pages, block.page_numbers)
            current_len += len(block_text)
            continue

        # If adding this block would exceed max size, flush first (but never split tables).
        is_table = block.kind in {"table", "fence"}
        prospective = current_len + (2 if current_parts else 0) + len(block_text)
        if current_parts and prospective > max_chars:
            # Don't flush if the current chunk is only a heading (keep heading with content/table).
            if not (len(current_parts) == 1 and current_parts[0].lstrip().startswith("#")):
                flush()
                # After flush, if there was a heading context, keep it with the new block.
                # (section_heading remains set.)

        # Never split inside a table: table blocks are atomic (we already ensured that).
        current_parts.append(block_text)
        current_pages = _merge_page_numbers(current_pages, block.page_numbers)
        current_len += len(block_text)
        if is_table:
            current_has_table = True

        # If this is a huge non-table paragraph block on its own, allow a soft split at newlines.
        if not is_table and len(block_text) > max_chars and len(current_parts) == 1:
            # Split oversized paragraph safely.
            lines = block_text.split("\n")
            buf: list[str] = []
            buf_len = 0
            for line in lines:
                if buf and (buf_len + len(line) + 1) > max_chars:
                    current_parts = ["\n".join(buf).strip()]
                    current_len = len(current_parts[0])
                    flush()
                    buf = [line]
                    buf_len = len(line)
                else:
                    buf.append(line)
                    buf_len += len(line) + 1
            if buf:
                current_parts = ["\n".join(buf).strip()]
                current_pages = _merge_page_numbers(block.page_numbers)
                current_len = len(current_parts[0])

    flush()
    return chunks
