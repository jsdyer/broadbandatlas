"""Small editions for regional mobile listing totals, separate from household coverage history."""
from datetime import date
import json
import re


def snapshot(meta):
    # Save only aggregate figures, with provider counts where available.
    # Road geometries and IDs in the live tiles always belong to the active export.
    return {
        "sha256": meta["sha256"], "processed": meta["processed"],
        "regions": {
            code: {key: data[key] for key in ("fileDate", "segments", "rows", "providerSegments")
                   if key in data}
            for code, data in meta["regions"].items()
        },
    }


def validate(edition, regions):
    if not re.fullmatch("[0-9a-f]{64}", edition["sha256"]) or set(edition["regions"]) != set(regions):
        raise ValueError("Incomplete road edition")
    for values in edition["regions"].values():
        segments, rows = values["segments"], values["rows"]
        if (date.fromisoformat(values["fileDate"]) > date.fromisoformat(edition["processed"])
                or not 0 < segments <= rows):
            raise ValueError("Invalid road dates or counts")
        if "providerSegments" in values:
            by_name = values["providerSegments"]
            if (not by_name or not all(name.strip() and 0 < n <= segments for name, n in by_name.items())
                    or not segments <= sum(by_name.values()) <= rows):
                raise ValueError("Invalid mobile provider totals")


def publish(meta, history, retain):
    current = snapshot(meta)
    previous = json.loads(history.read_text(encoding="utf-8")) if history.exists() else []
    for edition in [*previous, current]:
        validate(edition, current["regions"])
    last = previous[-1] if previous else None
    if last and last["sha256"] == current["sha256"]:
        # A collector upgrade can add per-provider counts to an already saved baseline.
        for code, old in last["regions"].items():
            if any(current["regions"][code].get(k) != v for k, v in old.items()):
                raise ValueError("Same road archive produced inconsistent counts")
        current["processed"] = last["processed"]
        previous[-1] = current
    else:
        if last:
            if (current["processed"] < last["processed"] or
                    any(row["sha256"] == current["sha256"] for row in previous)):
                raise ValueError("Older mobile road edition returned")
            for code, old in last["regions"].items():
                new = current["regions"][code]
                if (new["fileDate"] < old["fileDate"] or new["segments"] < old["segments"] * .8
                        or new["rows"] < old["rows"] * .8):
                    raise ValueError(f"Review date regression or loss of mobile records in {code}")
        previous.append(current)
    if retain:
        history.parent.mkdir(exist_ok=True, parents=True)
        history.write_text(json.dumps(previous, sort_keys=True, ensure_ascii=False, indent=2)+"\n",
                           encoding="utf-8")
    return previous
