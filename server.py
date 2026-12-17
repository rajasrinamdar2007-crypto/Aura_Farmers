#!/usr/bin/env python3
"""
Prototype: IMD-weather-based crop management advisory.
- Serves a small web UI and a JSON API.
- Uses local sample IMD-like forecast data (no live IMD integration).
- Rule-based, explainable advice per crop stage.

Run: python server.py
Then open: http://localhost:8000
"""
from __future__ import annotations

import json
import os
from datetime import datetime, date
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ROOT, "data")
PORT = int(os.environ.get("PORT", "8000"))


def load_json(name: str):
    with open(os.path.join(DATA_DIR, name), "r", encoding="utf-8") as f:
        return json.load(f)


CROP_RULES = load_json("crop_rules.json")
IMD_SAMPLE = load_json("imd_sample.json")


def parse_date(s: str) -> date:
    return datetime.strptime(s, "%Y-%m-%d").date()


def days_since(sowing_date: str, on_date: str) -> int:
    return (parse_date(on_date) - parse_date(sowing_date)).days


def get_stage(crop: dict, sowing_date: str, on_date: str) -> dict:
    d = days_since(sowing_date, on_date)
    for st in crop["stages"]:
        if st["startDay"] <= d <= st["endDay"]:
            return {**st, "daySinceSowing": d}
    # clamp to nearest
    if d < 0:
        st = crop["stages"][0]
        return {**st, "daySinceSowing": d, "note": "Before sowing date"}
    st = crop["stages"][-1]
    return {**st, "daySinceSowing": d, "note": "Beyond defined stage window; using last stage"}


def next3_rain(days: list, idx: int) -> float:
    window = days[idx : idx + 3]
    return sum(float(d.get("rain_mm", 0) or 0) for d in window)


def rule_matches(rule: dict, day: dict, rain_next3: float) -> bool:
    cond = rule.get("when", {})
    tmax = float(day.get("tmax_c", 0) or 0)
    tmin = float(day.get("tmin_c", 0) or 0)
    rh = float(day.get("rh_morning_pct", 0) or 0)
    rain = float(day.get("rain_mm", 0) or 0)
    wind = float(day.get("wind_kmph", 0) or 0)
    warning = (day.get("warning") or "").lower()

    checks = []
    if "tmax_min" in cond:
        checks.append(tmax >= cond["tmax_min"])
    if "tmax_max" in cond:
        checks.append(tmax <= cond["tmax_max"])
    if "tmin_min" in cond:
        checks.append(tmin >= cond["tmin_min"])
    if "tmin_max" in cond:
        checks.append(tmin <= cond["tmin_max"])
    if "humidity_min" in cond:
        checks.append(rh >= cond["humidity_min"])
    if "humidity_max" in cond:
        checks.append(rh <= cond["humidity_max"])
    if "rain_mm_min" in cond:
        checks.append(rain >= cond["rain_mm_min"])
    if "rain_mm_max" in cond:
        checks.append(rain <= cond["rain_mm_max"])
    if "wind_kmph_min" in cond:
        checks.append(wind >= cond["wind_kmph_min"])
    if "rain_mm_max_next3days" in cond:
        checks.append(rain_next3 <= cond["rain_mm_max_next3days"])
    if "rain_mm_min_next3days" in cond:
        checks.append(rain_next3 >= cond["rain_mm_min_next3days"])
    if "warning_contains" in cond:
        checks.append(cond["warning_contains"].lower() in warning)

    return bool(checks) and all(checks)


def priority_rank(p: str) -> int:
    return {"high": 3, "medium": 2, "low": 1}.get((p or "").lower(), 0)


def build_advisory(location_key: str, crop_key: str, sowing_date: str) -> dict:
    locations = IMD_SAMPLE["locations"]
    if location_key not in locations:
        raise ValueError(f"Unknown location '{location_key}'")
    crops = CROP_RULES["crops"]
    if crop_key not in crops:
        raise ValueError(f"Unknown crop '{crop_key}'")

    loc = locations[location_key]
    crop = crops[crop_key]
    days = loc["days"]
    if not days:
        raise ValueError("No forecast days available")

    today = days[0]["date"]
    stage = get_stage(crop, sowing_date, today)

    per_day = []
    all_items = []
    for idx, day in enumerate(days):
        rain_next3 = next3_rain(days, idx)
        stage_for_day = get_stage(crop, sowing_date, day["date"])
        items = []

        # crop-specific rules
        for rule in crop.get("rules", []):
            if stage_for_day["id"] not in rule.get("stages", []):
                continue
            if rule_matches(rule, day, rain_next3):
                adv = rule["advice"]
                items.append({
                    "id": rule["id"],
                    "date": day["date"],
                    "stage": stage_for_day["id"],
                    "category": adv["category"],
                    "priority": adv["priority"],
                    "action": adv["action"],
                    "message": adv["message"],
                    "reason": adv["reason"],
                    "trigger": {
                        "tmax_c": day.get("tmax_c"),
                        "tmin_c": day.get("tmin_c"),
                        "rain_mm": day.get("rain_mm"),
                        "rh_morning_pct": day.get("rh_morning_pct"),
                        "wind_kmph": day.get("wind_kmph"),
                        "rain_next3_mm": round(rain_next3, 1),
                        "warning": day.get("warning"),
                    },
                })

        # general warning rules
        for rule in CROP_RULES.get("general_rules", []):
            if rule_matches(rule, day, rain_next3):
                adv = rule["advice"]
                items.append({
                    "id": rule["id"],
                    "date": day["date"],
                    "stage": stage_for_day["id"],
                    "category": adv["category"],
                    "priority": adv["priority"],
                    "action": adv["action"],
                    "message": adv["message"],
                    "reason": adv["reason"],
                    "trigger": {"warning": day.get("warning"), "rain_mm": day.get("rain_mm"), "wind_kmph": day.get("wind_kmph")},
                })

        # sort and dedupe by (category, action)
        seen = set()
        deduped = []
        for it in sorted(items, key=lambda x: (-priority_rank(x["priority"]), x["category"], x["action"])):
            key = (it["category"], it["action"], it["date"])
            if key in seen:
                continue
            seen.add(key)
            deduped.append(it)

        per_day.append({
            "date": day["date"],
            "stage": stage_for_day,
            "weather": day,
            "rain_next3_mm": round(rain_next3, 1),
            "advisories": deduped,
        })
        all_items.extend(deduped)

    # top actions: highest priority across next 3 days, unique by action
    top = []
    seen_actions = set()
    for it in sorted(all_items, key=lambda x: (-priority_rank(x["priority"]), x["date"])):
        # prefer next 3 days for "top"
        if it["date"] > days[min(2, len(days)-1)]["date"]:
            continue
        k = it["action"]
        if k in seen_actions:
            continue
        seen_actions.add(k)
        top.append(it)
        if len(top) >= 5:
            break

    return {
        "meta": {
            "source": IMD_SAMPLE.get("source"),
            "location": {k: loc[k] for k in ["name", "lat", "lon", "issued_at"]},
            "location_key": location_key,
            "crop": {"key": crop_key, "name": crop["name"]},
            "sowing_date": sowing_date,
            "current_stage": stage,
            "generated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "disclaimer": "Prototype advisory based on sample forecast and generic rules. Verify with local IMD agromet bulletin and agronomist before critical actions.",
        },
        "top_actions": top,
        "forecast": per_day,
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _send_json(self, obj, status=HTTPStatus.OK):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            return self._send_json({"ok": True})

        if parsed.path == "/api/meta":
            return self._send_json({
                "locations": [{"key": k, "name": v["name"]} for k, v in IMD_SAMPLE["locations"].items()],
                "crops": [{"key": k, "name": v["name"]} for k, v in CROP_RULES["crops"].items()],
                "source": IMD_SAMPLE.get("source"),
                "forecast_start_date": IMD_SAMPLE.get("forecast_start_date"),
            })

        if parsed.path == "/api/advisory":
            qs = parse_qs(parsed.query)
            location = (qs.get("location") or [None])[0]
            crop = (qs.get("crop") or [None])[0]
            sowing = (qs.get("sowing_date") or [None])[0]
            if not (location and crop and sowing):
                return self._send_json({"error": "Missing required params: location, crop, sowing_date (YYYY-MM-DD)"}, status=HTTPStatus.BAD_REQUEST)
            try:
                # validate date
                parse_date(sowing)
                result = build_advisory(location, crop, sowing)
                return self._send_json(result)
            except Exception as e:
                return self._send_json({"error": str(e)}, status=HTTPStatus.BAD_REQUEST)

        # default: static files (index.html)
        if parsed.path == "/":
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, fmt, *args):
        # quieter logs
        print("%s - %s" % (self.address_string(), fmt % args))


def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Crop advisory prototype running at http://localhost:{PORT}")
    print("Using sample IMD-like data from data/imd_sample.json (no live IMD).")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
