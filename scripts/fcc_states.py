"""Summarize the FCC's state availability-file manifest without downloading location records."""
from collections import defaultdict
from datetime import datetime, timezone
from urllib.parse import urlencode
import json
from fcc_editions import ROOT, read_json

BASE = "https://broadbandmap.fcc.gov/api/public/map/downloads/listAvailabilityData/"
PATH = ROOT / "web" / "sources" / "fcc-states.json"


def refresh(dates, headers):
    release = max(row["as_of"] for row in dates if row["type"].lower() == "availability")
    if PATH.exists() and json.loads(PATH.read_text())["release"] == release:
        return
    params = urlencode({"category":"State", "subcategory":"Location Coverage", "technology_type":"Fixed Broadband"})
    payload = read_json(BASE + release + "?" + params, headers)
    by_state = defaultdict(dict)
    seen = set()
    for row in payload["data"]:
        state = str(row.get("state_fips") or "").zfill(2)
        tech = (row.get("technology_code_desc") or row.get("technology_code") or "").strip()
        if not tech or state == "00" or row["category"] != "State" or row["subcategory"] != "Location Coverage":
            continue
        fid = str(row["file_id"])
        if fid in seen:
            continue
        seen.add(fid)
        records = int(str(row["record_count"]).replace(",",""))
        if records < 0:
            raise ValueError("Invalid FCC record count")
        by_state[state][tech] = by_state[state].get(tech,0) + records
    if len(by_state)<50:
        raise ValueError(f"FCC manifest returned {len(payload['data'])} files covering {len(by_state)} states")
    data = dict(release=release,checked=datetime.now(timezone.utc).date().isoformat(),states=by_state,
                source=BASE+release+"?"+params)
    temp=PATH.with_suffix(".tmp")
    temp.write_text(json.dumps(data,sort_keys=True,ensure_ascii=False)+"\n")
    temp.replace(PATH)
    print(f"Mapped FCC availability file counts for {len(by_state)} states and territories")
