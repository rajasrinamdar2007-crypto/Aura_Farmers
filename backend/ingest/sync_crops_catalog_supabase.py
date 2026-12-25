"""Sync PMFBY-enriched regions and season from crops_catalog.json to Supabase.

Updates ONLY crop rows that already exist in both the local catalog and the
remote ``crops_catalog`` table; no inserts or deletes are performed, so extra
remote rows are preserved. Requires migration
``backend/supabase/migrations/002_crops_catalog_season.sql`` to have been run.

Uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the root .env file.

Usage (from repository root):
    python backend/ingest/sync_crops_catalog_supabase.py --dry-run
    python backend/ingest/sync_crops_catalog_supabase.py
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CATALOG = ROOT / "backend" / "output" / "crops_catalog.json"
DEFAULT_ENV = ROOT / ".env"
USER_AGENT = "FarmSahayak-CatalogSync/1.0"


class SyncError(RuntimeError):
    """Raised when Supabase credentials or API calls fail."""


def read_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def get_supabase_config(env: dict[str, str]) -> tuple[str, str]:
    url = env.get("SUPABASE_URL", "").rstrip("/")
    key = env.get("SUPABASE_SERVICE_ROLE_KEY") or env.get("SUPABASE_KEY") or ""
    if not url or not key:
        raise SyncError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env")
    return url, key


def supabase_request(
    base_url: str,
    key: str,
    method: str,
    path: str,
    body: dict[str, Any] | None = None,
) -> Any:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Accept": "application/json",
        "User-Agent": USER_AGENT,
    }
    if data is not None:
        headers["Content-Type"] = "application/json"
        headers["Prefer"] = "return=representation"
    request = urllib.request.Request(f"{base_url}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            text = response.read().decode("utf-8")
            return json.loads(text) if text.strip() else []
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        if exc.code == 400 and "crops_catalog.season" in detail:
            raise SyncError(
                "Remote crops_catalog has no 'season' column; run "
                "backend/supabase/migrations/002_crops_catalog_season.sql in the Supabase SQL editor first"
            ) from exc
        raise SyncError(f"Supabase {method} {path} failed ({exc.code}): {detail}") from exc
    except urllib.error.URLError as exc:
        raise SyncError(f"Supabase {method} {path} failed: {exc}") from exc


def compute_changes(
    local: dict[str, dict[str, Any]], remote_rows: list[dict[str, Any]]
) -> tuple[dict[str, dict[str, list[str]]], set[str], set[str]]:
    """Return (patches, local_only_ids, remote_only_ids) for regions + season only."""
    remote = {row["crop_id"]: row for row in remote_rows}
    patches: dict[str, dict[str, list[str]]] = {}
    for crop_id, crop in local.items():
        if crop_id not in remote:
            continue
        target = {
            "regions": list(crop.get("regions") or []),
            "season": list(crop.get("season") or []),
        }
        current = {
            "regions": list(remote[crop_id].get("regions") or []),
            "season": list(remote[crop_id].get("season") or []),
        }
        if target != current:
            patches[crop_id] = target
    return patches, set(local) - set(remote), set(remote) - set(local)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=DEFAULT_CATALOG)
    parser.add_argument("--env", type=Path, default=DEFAULT_ENV)
    parser.add_argument("--dry-run", action="store_true", help="Show pending changes without writing")
    args = parser.parse_args(argv)

    base_url, key = get_supabase_config(read_env(args.env))
    local = json.loads(args.catalog.read_text(encoding="utf-8"))
    remote_rows = supabase_request(base_url, key, "GET", "/rest/v1/crops_catalog?select=crop_id,regions,season&limit=1000")
    patches, local_only, remote_only = compute_changes(local, remote_rows)

    print(f"Local crops: {len(local)}; remote rows: {len(remote_rows)}")
    if remote_only:
        print(f"  remote-only rows (untouched): {', '.join(sorted(remote_only))}")
    if local_only:
        print(f"  local-only rows (not inserted): {', '.join(sorted(local_only))}")
    print(f"Crops needing update: {len(patches)} -> {', '.join(sorted(patches)) or '(none)'}")

    if args.dry_run:
        print("Dry run: no changes written.")
        return 0

    for crop_id in sorted(patches):
        encoded = urllib.parse.quote(crop_id, safe="")
        supabase_request(
            base_url,
            key,
            "PATCH",
            f"/rest/v1/crops_catalog?crop_id=eq.{encoded}",
            patches[crop_id],
        )
    print(f"Patched {len(patches)} rows in Supabase crops_catalog.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (SyncError, json.JSONDecodeError, OSError) as exc:
        print(f"Catalog sync failed: {exc}", file=sys.stderr)
        sys.exit(1)
