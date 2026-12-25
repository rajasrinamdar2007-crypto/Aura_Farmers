"""Offline unit tests for the PMFBY snapshot crawler (no network calls)."""

from __future__ import annotations

import base64
import json

import pytest
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

from backend.ingest.crawl_pmfby import (
    CrawlError,
    build_records,
    decrypt_payload,
    diff_records,
    select_combos,
    write_snapshot,
)


def _encrypt(payload: dict, key: bytes, iv: bytes) -> str:
    plaintext = json.dumps(payload).encode("utf-8")
    # PKCS7 pad to AES block size so ciphertext length is a multiple of 16.
    pad_len = 16 - (len(plaintext) % 16)
    data = plaintext + bytes([pad_len]) * pad_len
    encryptor = Cipher(algorithms.AES(key), modes.CBC(iv)).encryptor()
    ciphertext = encryptor.update(data) + encryptor.finalize()
    return "v1." + ciphertext.hex() + "." + base64.b64encode(key).decode() + "." + base64.b64encode(iv).decode()


def test_decrypt_payload_hex_envelope():
    key = b"0123456789abcdef" * 2
    iv = b"fedcba9876543210"
    envelope = _encrypt({"status": True, "data": [{"cropName": "Cotton"}]}, key, iv)
    assert decrypt_payload(envelope) == {"status": True, "data": [{"cropName": "Cotton"}]}


def test_decrypt_payload_plain_and_json_string():
    assert decrypt_payload('{"status": true, "data": 1}') == {"status": True, "data": 1}
    assert decrypt_payload(json.dumps('{"status": true, "data": 2}')) == {"status": True, "data": 2}


def test_decrypt_payload_rejects_failed_status():
    with pytest.raises(CrawlError, match="failure"):
        decrypt_payload('{"status": false, "error": "bad request"}')


def test_select_combos_filters_state_and_year():
    rows = [
        {"sssyID": "1", "sssyName": {"stateName": "MAHARASHTRA", "year": "2026"}},
        {"sssyID": "2", "sssyName": {"stateName": "MAHARASHTRA", "year": "2025"}},
        {"sssyID": "3", "sssyName": {"stateName": "GUJARAT", "year": "2026"}},
    ]
    assert [r["sssyID"] for r in select_combos(rows, "maharashtra", "2026")] == ["1"]


def test_build_records_and_diff():
    combo = {"sssyID": "04012726", "sssyName": {"year": "2026", "seasonName": "Kharif", "schemeNameShort": "PMFBY"}}
    districts = [{"level3ID": "D1", "level3Code": "522", "level3Name": "Ahilyanagar", "insuranceCompany": {"insuranceCompanyName": "IFFCO TOKIO"}}]
    crops = {"D1": [{"cropID": "C1", "cropCode": "011903700", "cropName": "Black Gram (Urad)"}]}
    premiums = {("D1", "C1"): [{"indemnityLevel": 70, "sumInsured": 26000, "farmerShareValue": 520, "insuranceCompanyName": "IFFCO TOKIO"}]}
    records = build_records(combo, "MAHARASHTRA", districts, crops, premiums)
    assert len(records) == 1
    assert records[0]["districtName"] == "Ahilyanagar"
    assert records[0]["sumInsured"] == 26000

    changed = [dict(records[0], sumInsured=27000)]
    assert diff_records(records, changed) == {"added": 0, "removed": 0, "changed": 1}
    assert diff_records(records, []) == {"added": 0, "removed": 1, "changed": 0}


def test_write_snapshot_is_atomic_and_keeps_backup(tmp_path):
    path = tmp_path / "snapshot.json"
    write_snapshot(path, {"records": [{"v": 1}]})
    write_snapshot(path, {"records": [{"v": 2}]})
    assert json.loads(path.read_text(encoding="utf-8")) == {"records": [{"v": 2}]}
    assert json.loads(path.with_suffix(".json.bak").read_text(encoding="utf-8")) == {"records": [{"v": 1}]}
    assert not path.with_suffix(".json.tmp").exists()
