"""Offline unit tests for the Supabase catalog sync diff logic."""

from __future__ import annotations

from backend.ingest.sync_crops_catalog_supabase import compute_changes, get_supabase_config, read_env


def test_compute_changes_only_updates_existing_crops():
    local = {
        "black_gram": {"regions": ["Konkan", "Akola"], "season": ["Kharif"]},
        "wheat": {"regions": ["Konkan"], "season": ["Rabi"]},
        "local_only": {"regions": ["Konkan"], "season": []},
    }
    remote = [
        {"crop_id": "black_gram", "regions": ["Konkan"], "season": None},
        {"crop_id": "wheat", "regions": ["Konkan"], "season": ["Rabi"]},
        {"crop_id": "remote_only", "regions": [], "season": []},
    ]
    patches, local_only, remote_only = compute_changes(local, remote)
    assert patches == {"black_gram": {"regions": ["Konkan", "Akola"], "season": ["Kharif"]}}
    assert local_only == {"local_only"}
    assert remote_only == {"remote_only"}


def test_read_env_and_config(tmp_path):
    env_file = tmp_path / ".env"
    env_file.write_text(
        '# comment\nSUPABASE_URL="https://example.supabase.co"\nSUPABASE_SERVICE_ROLE_KEY=secret\n',
        encoding="utf-8",
    )
    assert get_supabase_config(read_env(env_file)) == ("https://example.supabase.co", "secret")
