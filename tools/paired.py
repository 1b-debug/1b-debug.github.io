"""Derive publishable per-sequence contrasts, never copying geometry or labels."""

import csv
import json
from statistics import mean

from export import OUT, sha, write

root = OUT.parents[1] / "robust-multisensor-tracking"
table = root / "results/tracking-v1/tracking.csv"
summary = table.with_name("summary.json")
cfg = root / "configs/tracking-v1.json"
config = json.loads(cfg.read_bytes())
summary_data = json.loads(summary.read_bytes())["Car"]
conditions = config["primary"] + config["additional"]
with table.open(newline="") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 1470
seqs = sorted({r["sequence"] for r in rows})
assert len(seqs) == 7
matrix = {}
for seq in seqs:
    source = [r for r in rows if r["sequence"] == seq and r["category"] == "Car"]
    assert len({r["cache"] for r in source}) == 1
    matrix[seq] = {}
    for c in conditions:
        values = {}
        for method in ["F", "Q", "I", "QI"]:
            (row,) = [
                r for r in source if r["condition"] == c and r["method"] == method
            ]
            assert int(row["3d_gt"]) > 0
            values[method] = float(row["3d_HOTA"])
        assert (
            abs(
                values["QI"]
                - values["F"]
                - summary_data["condition"][c]["sequences"][seq]
            )
            < 1e-10
        )
        matrix[seq][c] = values
    delta = mean(matrix[seq][c]["QI"] - matrix[seq][c]["F"] for c in config["primary"])
    assert abs(delta - summary_data["primary"]["QI-F"]["sequences"][seq]) < 1e-10
write(
    OUT / "paired.json",
    {
        "hota": matrix,
        "primary": config["primary"],
        "digests": {p.name: sha(p) for p in [table, summary, cfg]},
        "recovery": summary_data["recovery"],
    },
)
print(sha(OUT / "paired.json"))
