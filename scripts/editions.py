"""Retain comparable ISED band editions, including gaps and same-date corrections."""

import gzip, json, hashlib
from datetime import datetime, timezone
from pathlib import Path


def pack(v):
    return json.dumps(v, sort_keys=True, separators=(",", ":")).encode()


def compare(a, b):
    counts = dict(
        higher=0, lower=0, unchanged=0, gained_measure=0, lost_measure=0, unknown=0
    )
    for k in a.keys() | b.keys():
        x, y = a.get(k), b.get(k)
        if x is None:
            label = "unknown" if y is None else "gained_measure"
        elif y is None:
            label = "lost_measure"
        else:
            label = "higher" if y > x else "lower" if y < x else "unchanged"
        counts[label] += 1
    return counts


def publish(folder, root, retain, source):
    idx = json.loads((folder / "index.json").read_text())
    cells = {
        r[0]: r[3]
        for region, _, n in idx["regions"]
        if n
        for r in json.loads((folder / (region + ".json")).read_text())
    }
    if any(v is not None and v not in range(5) for v in cells.values()):
        raise ValueError("Unknown coverage band")
    history = [
        json.loads(gzip.decompress(p.read_bytes()))
        for p in sorted(root.glob("*.json.gz"))
    ]
    last = history[-1] if history else None
    if last and (
        idx["coverageDate"] < last["date"] or len(cells) < len(last["cells"]) * 0.8
    ):
        raise ValueError("Coverage regressed or lost many cells. Review the source.")
    if not last or (idx["coverageDate"], idx["gridDate"], cells) != (
        last["date"],
        last["grid"],
        last["cells"],
    ):
        edition = dict(
            date=idx["coverageDate"],
            grid=idx["gridDate"],
            observed=datetime.now(timezone.utc).isoformat(timespec="seconds"),
            sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
            cells=cells,
        )
        if retain:
            root.mkdir(exist_ok=True)
            (root / f"{len(history)+1:05d}.json.gz").write_bytes(
                gzip.compress(pack(edition), mtime=0)
            )
        history.append(edition)
    summary = []
    for i, e in enumerate(history):
        summary.append(
            {k: v for k, v in e.items() if k != "cells"}
            | dict(
                measured=sum(x is not None for x in e["cells"].values()),
                change=compare(history[i - 1]["cells"], e["cells"]) if i else None,
            )
        )
    (folder / "editions.json").write_bytes(pack(summary))
    keys = set().union(*(e["cells"] for e in history))
    for region, _, _ in idx["regions"]:
        rows = {
            k: [e["cells"].get(k, "absent") for e in history]
            for k in keys
            if k.startswith(region)
        }
        (folder / (region + "-history.json")).write_bytes(
            pack(dict(editions=summary, rows=rows))
        )
