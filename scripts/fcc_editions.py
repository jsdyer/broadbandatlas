import json
import os
from datetime import date, datetime, timezone
from html import escape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read_json(url, headers):
    request = Request(url, headers={"Accept": "application/json", **headers})
    with build_opener(NoRedirect).open(request, timeout=25) as response:
        raw = response.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError("response exceeds the expected size")
    return json.loads(raw)


SOURCE = "FCC Broadband Data Collection"
BINDINGS = ("FCC_BDC_API_TOKEN", "FCC_BDC_USERNAME")
SNAPSHOT = Path("sources/fcc-editions.json")
ENDPOINT = "https://broadbandmap.fcc.gov/api/public/map/listAsOfDates"


def editions(payload):
    rows = payload["data"]
    if not isinstance(rows, list) or not rows:
        raise ValueError("missing release dates")
    records = set()
    for row in rows:
        kind = row["data_type"]
        if not isinstance(kind, str) or not kind.strip():
            raise ValueError("missing filing type")
        as_of = date.fromisoformat(row["as_of_date"][:10])
        records.add((as_of.isoformat(), kind.strip()))
    return [{"as_of": day, "type": kind} for day, kind in sorted(records, reverse=True)]


def collect():
    data = read_json(ENDPOINT, {"username": os.environ["FCC_BDC_USERNAME"],
                                "hash_value": os.environ["FCC_BDC_API_TOKEN"]})
    return {"records": editions(data)}


def render(site):
    path = site / SNAPSHOT
    if not path.exists():
        return "<p>The first FCC edition check is pending.</p>"
    data = json.loads(path.read_text(encoding="utf-8"))
    dates = {}
    for row in data["records"]:
        dates.setdefault(row["as_of"], []).append(row["type"])
    rows = "".join(f'<tr><td>{escape(day)}</td><td>{escape(", ".join(sorted(types)))}</td></tr>'
                   for day, types in sorted(dates.items(), reverse=True))
    return (f'<p>Checked {escape(data["checked_at"][:10])} UTC. The FCC lists {len(dates)} distinct as-of dates.</p>'
            '<table><caption>U.S. broadband filing editions</caption><thead><tr><th scope="col">As of</th>'
            '<th scope="col">Data series</th></tr></thead><tbody>' + rows + '</tbody></table>')


def main():
    if any(not os.environ.get(name, "").strip() for name in BINDINGS):
        print("::warning::" + SOURCE + " credentials are incomplete. No new capture.")
        return
    try:
        data = collect()
        from fcc_states import refresh
        refresh(data["records"], {"username": os.environ[BINDINGS[1]], "hash_value": os.environ[BINDINGS[0]]})
        try:
            from fcc_summary import refresh as summarize
            summarize(data["records"], {"username": os.environ[BINDINGS[1]], "hash_value": os.environ[BINDINGS[0]]})
        except Exception as exc:
            print("::warning::FCC state summary unavailable. Previous data retained.", type(exc).__name__, getattr(exc, "code", ""))
        data["checked_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        path = ROOT / "web" / SNAPSHOT
        path.parent.mkdir(parents=True, exist_ok=True)
        pending = path.with_suffix(".tmp")
        pending.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
        pending.replace(path)
    except HTTPError as exc:
        raise SystemExit(f"{SOURCE} returned HTTP {exc.code}.") from None
    except (OSError, URLError, ValueError, TypeError, KeyError, IndexError):
        raise SystemExit(f"{SOURCE} returned an unavailable or unexpected response.") from None
    print(f"{SOURCE}: verified {len(data['records'])} records.")


if __name__ == "__main__":
    main()
