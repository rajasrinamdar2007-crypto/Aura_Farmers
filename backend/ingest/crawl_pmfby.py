"""Polite, snapshot-based crawler for PMFBY notified crops and premiums.

Targets only a single state and year (default: MAHARASHTRA, 2026) and reads the
same public, unauthenticated JSON endpoints used by the pmfby.gov.in Insurance
Premium Calculator. Responses are AES-256-CBC encrypted in the portal's
``v1.<hex-ciphertext>.<base64-key>.<base64-iv>`` envelope; the key/iv travel
with the response and are used only to decode the payload already sent to the
browser.

Requires ``cryptography`` (``pip install "cryptography>=42"``).

Usage (from repository root):
    python backend/ingest/crawl_pmfby.py --year 2026 --state MAHARASHTRA
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

try:
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
except ImportError as exc:  # pragma: no cover - exercised by operators, not unit tests
    raise SystemExit("Missing dependency: pip install 'cryptography>=42'") from exc

BASE_URL = "https://pmfby.gov.in"
DEFAULT_OUTPUT = Path(__file__).resolve().parents[1] / "output" / "pmfby_maharashtra_2026.json"
USER_AGENT = "FarmSahayak-PMFBY-Snapshot/1.0 (agricultural notification cache; educational use)"

ENDPOINTS = {
    "sssy": "/landingPage/sssyList",
    "states": "/landingPage/states",
    "districts": "/landingPage/districtState",
    "crops": "/cropNotification/cropList",
    "premium": "/landingPage/calculatePremium",
}


class CrawlError(RuntimeError):
    """Raised when an endpoint fails or returns an unexpected payload."""


def decrypt_payload(raw: str) -> dict[str, Any]:
    """Decode a ``v1.*`` response envelope (or plain JSON) into a dict."""
    text = raw.strip()
    if text.startswith('"') and text.endswith('"'):
        text = json.loads(text)
    if not isinstance(text, str):
        raise CrawlError(f"Expected a string response, got {type(text).__name__}")
    if not text.startswith("v1."):
        return _parse_json_object(text)

    parts = text.split(".")
    if len(parts) not in (4, 5):
        raise CrawlError(f"Unexpected v1 envelope with {len(parts)} parts")
    hex_ciphertext = all(c in "0123456789abcdefABCDEF" for c in parts[1])
    if hex_ciphertext:
        if len(parts) != 4:
            raise CrawlError("Unexpected hex v1 envelope layout")
        ciphertext = bytes.fromhex(parts[1])
        key_b64, iv_b64 = parts[2], parts[3]
    else:
        ciphertext = base64.b64decode(".".join(parts[3:]))
        key_b64, iv_b64 = parts[1], parts[2]

    key = base64.b64decode(key_b64).decode("utf-8")
    iv = base64.b64decode(iv_b64).decode("utf-8")
    decipher = Cipher(algorithms.AES(key.encode("utf-8")), modes.CBC(iv.encode("utf-8"))).decryptor()
    plaintext = (decipher.update(ciphertext) + decipher.finalize()).decode("utf-8")
    return _parse_json_object(plaintext)


def _parse_json_object(text: str) -> dict[str, Any]:
    """Parse JSON tolerating block-mode padding bytes after the closing brace."""
    stripped = text.rstrip("\x00 \t\r\n")
    end = max(stripped.rfind("}"), stripped.rfind("]"))
    if end < 0:
        raise CrawlError("No JSON object found in decrypted payload")
    try:
        parsed = json.loads(stripped[: end + 1])
    except json.JSONDecodeError as exc:
        raise CrawlError(f"Invalid JSON payload: {exc}") from exc
    if not isinstance(parsed, dict):
        raise CrawlError("Expected a JSON object payload")
    if not parsed.get("status"):
        raise CrawlError(f"Portal reported failure: {parsed.get('error') or 'unknown error'}")
    return parsed


class PmfbyClient:
    """Rate-limited client for the public premium-calculator endpoints."""

    def __init__(
        self,
        delay: float = 0.4,
        timeout: float = 25.0,
        retries: int = 3,
        base_url: str = BASE_URL,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.delay = delay
        self.timeout = timeout
        self.retries = retries
        self.base_url = base_url.rstrip("/")
        self.sleep = sleep
        self.calls = 0

    def get(self, endpoint: str, params: dict[str, str] | None = None) -> Any:
        path = ENDPOINTS[endpoint]
        query = ("?" + urllib.parse.urlencode(params)) if params else ""
        url = f"{self.base_url}{path}{query}"
        last_error: Exception | None = None
        for attempt in range(1, self.retries + 1):
            self.sleep(self.delay + random.uniform(0.0, 0.15))
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    raw = response.read().decode("utf-8")
                self.calls += 1
                payload = decrypt_payload(raw)
                if not payload.get("status"):
                    raise CrawlError(f"{endpoint} failed: {payload.get('error')}")
                return payload.get("data")
            except (urllib.error.URLError, TimeoutError, CrawlError, ValueError) as exc:
                last_error = exc
                if isinstance(exc, urllib.error.HTTPError) and 400 <= exc.code < 500 and exc.code != 429:
                    break
                if attempt < self.retries:
                    self.sleep(min(8.0, 1.5 * (2 ** (attempt - 1))))
        raise CrawlError(f"GET {path} failed after {self.retries} attempt(s): {last_error}")


def select_combos(sssy_rows: list[dict[str, Any]], state: str, year: str) -> list[dict[str, Any]]:
    """Keep only season/scheme rows for the requested state and year."""
    target = state.strip().upper()
    return [
        row
        for row in sssy_rows
        if row.get("sssyName", {}).get("stateName", "").strip().upper() == target
        and str(row.get("sssyName", {}).get("year")) == str(year)
    ]


def build_records(
    combo: dict[str, Any],
    state_name: str,
    districts: list[dict[str, Any]],
    crops_by_district: dict[str, list[dict[str, Any]]],
    premiums_by_district_crop: dict[tuple[str, str], list[dict[str, Any]]],
) -> list[dict[str, Any]]:
    """Flatten one season/scheme combination into district+crop premium rows."""
    name = combo["sssyName"]
    records: list[dict[str, Any]] = []
    for district in districts:
        district_id = district["level3ID"]
        for crop in crops_by_district.get(district_id, []):
            crop_id = crop["cropID"]
            for premium in premiums_by_district_crop.get((district_id, crop_id), []):
                records.append(
                    {
                        "year": str(name["year"]),
                        "season": name["seasonName"],
                        "scheme": name["schemeNameShort"],
                        "sssyID": combo["sssyID"],
                        "state": state_name,
                        "districtID": district_id,
                        "districtCode": district.get("level3Code"),
                        "districtName": district["level3Name"],
                        "districtInsuranceCompany": (district.get("insuranceCompany") or {}).get(
                            "insuranceCompanyName"
                        ),
                        "cropID": crop_id,
                        "cropCode": crop.get("cropCode"),
                        "cropName": crop["cropName"],
                        "categoryName": crop.get("categoryName"),
                        "cropType": crop.get("cropType"),
                        "indemnityLevel": premium.get("indemnityLevel"),
                        "premiumRate": premium.get("premiumRate"),
                        "farmerShare": premium.get("farmerShare"),
                        "farmerShareValue": premium.get("farmerShareValue"),
                        "goiShareValue": premium.get("goiShareValue"),
                        "stateShareValue": premium.get("stateShareValue"),
                        "sumInsured": premium.get("sumInsured"),
                        "cutOfDate": premium.get("cutOfDate"),
                        "appCutoffDate": premium.get("appCutoffDate"),
                        "bankLoaneeCutoffDate": premium.get("bankLoaneeCutoffDate"),
                        "bankNonloaneeCutoffDate": premium.get("bankNonloaneeCutoffDate"),
                        "cscCutoffdate": premium.get("cscCutoffdate"),
                        "bankPremiumDebitCutoffDate": premium.get("bankPremiumDebitCutoffDate"),
                        "insuranceCompanyName": premium.get("insuranceCompanyName"),
                        "tollFreeNumber": premium.get("tollFreeNumber"),
                    }
                )
    return records


def diff_records(
    previous: list[dict[str, Any]], current: list[dict[str, Any]]
) -> dict[str, int]:
    """Summarize snapshot changes keyed by (sssyID, districtID, cropID, indemnityLevel)."""
    def key(row: dict[str, Any]) -> tuple[Any, ...]:
        return (
            row.get("sssyID"),
            row.get("districtID"),
            row.get("cropID"),
            row.get("indemnityLevel"),
        )

    old = {key(row): row for row in previous}
    new = {key(row): row for row in current}
    return {
        "added": len(new.keys() - old.keys()),
        "removed": len(old.keys() - new.keys()),
        "changed": sum(1 for k in old.keys() & new.keys() if old[k] != new[k]),
    }


def crawl(client: PmfbyClient, state: str, year: str) -> dict[str, Any]:
    """Fetch the full snapshot for one state and year (all seasons and schemes)."""
    sssy_rows = client.get("sssy") or []
    combos = select_combos(sssy_rows, state, year)
    if not combos:
        raise CrawlError(f"No {state} {year} season/scheme combos found on the portal")

    state_rows = (client.get("states") or {}).get("hierarchy", {}).get("level2", [])
    state_match = next(
        (row for row in state_rows if row.get("level2Name", "").strip().upper() == state.strip().upper()),
        None,
    )
    if not state_match:
        raise CrawlError(f"State {state!r} not found in /landingPage/states")
    state_id = state_match["level2ID"]
    state_name = state_match["level2Name"]

    records: list[dict[str, Any]] = []
    counts: dict[str, dict[str, int]] = {}
    for combo in combos:
        sssy_id = combo["sssyID"]
        districts = (client.get("districts", {"stateID": state_id, "sssyID": sssy_id}) or {}).get(
            "hierarchy", {}
        ).get("level3", [])
        crops_by_district: dict[str, list[dict[str, Any]]] = {}
        premiums_by_district_crop: dict[tuple[str, str], list[dict[str, Any]]] = {}
        for district in districts:
            district_id = district["level3ID"]
            crops = client.get("crops", {"sssyID": sssy_id, "districtID": district_id}) or []
            crops_by_district[district_id] = crops
            for crop in crops:
                crop_id = crop["cropID"]
                premiums_by_district_crop[(district_id, crop_id)] = client.get(
                    "premium",
                    {"sssyID": sssy_id, "districtID": district_id, "cropID": crop_id},
                ) or []
        combo_records = build_records(
            combo, state_name, districts, crops_by_district, premiums_by_district_crop
        )
        records.extend(combo_records)
        label = f"{combo['sssyName']['year']} {combo['sssyName']['seasonName']} {combo['sssyName']['schemeNameShort']}"
        counts[label] = {
            "districts": len(districts),
            "crops": sum(len(v) for v in crops_by_district.values()),
            "records": len(combo_records),
        }
        print(f"  {label}: {len(districts)} districts, {counts[label]['crops']} crop entries, {len(combo_records)} records", flush=True)

    if not records:
        raise CrawlError("Crawl produced zero records; refusing to write an empty snapshot")

    return {
        "source": "pmfby.gov.in Insurance Premium Calculator",
        "state": state_name,
        "year": str(year),
        "crawledAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "combinations": counts,
        "records": records,
    }


def write_snapshot(path: Path, snapshot: dict[str, Any]) -> None:
    """Write atomically, keeping one backup of the previous good snapshot."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    json.loads(tmp.read_text(encoding="utf-8"))  # validate before replacing
    if path.exists():
        path.replace(path.with_suffix(path.suffix + ".bak"))
    os.replace(tmp, path)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", default="2026", help="Notification year to crawl (default: 2026)")
    parser.add_argument("--state", default="MAHARASHTRA", help="State name (default: MAHARASHTRA)")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Snapshot JSON path")
    parser.add_argument("--delay", type=float, default=0.4, help="Minimum seconds between requests")
    parser.add_argument("--timeout", type=float, default=25.0, help="HTTP timeout in seconds")
    parser.add_argument("--retries", type=int, default=3, help="Attempts per failed request")
    args = parser.parse_args(argv)

    previous_records: list[dict[str, Any]] = []
    if args.output.exists():
        try:
            previous_records = json.loads(args.output.read_text(encoding="utf-8")).get("records", [])
        except (json.JSONDecodeError, OSError):
            previous_records = []

    client = PmfbyClient(delay=args.delay, timeout=args.timeout, retries=args.retries)
    print(f"Crawling {args.state} {args.year} from {BASE_URL} ...", flush=True)
    snapshot = crawl(client, args.state, args.year)
    diff = diff_records(previous_records, snapshot["records"])
    write_snapshot(args.output, snapshot)
    print(
        f"Wrote {len(snapshot['records'])} records to {args.output} "
        f"({client.calls} requests; +{diff['added']} / -{diff['removed']} / ~{diff['changed']} changed)",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except CrawlError as exc:
        print(f"PMFBY crawl failed: {exc}", file=sys.stderr)
        sys.exit(1)
