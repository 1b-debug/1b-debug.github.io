"""Independent comparison to the original full-precision simulation rows."""

import argparse
import gzip
import hashlib
import json
import random
import statistics
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path)
args = parser.parse_args()
data = root / "data"
index = json.loads((data / "index.json").read_bytes())
pairs = []
rng = random.Random(10127)
checks = []
for name, clip in index["clips"].items():
    file = args.folder / (name + ".jsonl.gz")
    payload = (data / (name + ".json")).read_bytes()
    assert hashlib.sha256(payload).hexdigest() == clip["digest"]
    assert hashlib.sha256(file.read_bytes()).hexdigest() == clip["sha"]
    listed = json.loads(payload)
    with gzip.open(file) as f:
        records = list(map(json.loads, f))
    assert len(listed) == len(records) == clip["n"]
    assert min(item["separation"] for item in records) == clip["min_separation"]
    for i in rng.sample(range(len(records)), 3):
        src, out = records[i], listed[i]
        for key in ["ego", "actor", "relative", "separation", "plan", "ttc", "t"]:
            assert src[key] == out[key]
        assert src["frame"] == i
        for a, b in zip(src["obs"], out["obs"], strict=True):
            for k in b:
                assert a[k] == b[k]
        for a, b in zip(src["tracks"], out["tracks"], strict=True):
            assert (
                a["id"] == b["id"]
                and a["x"] == b["x"]
                and a["forecast"]["1.0"] == b["next"]
            )
        checks.append((name, i, out["separation"], out["ego"][3]))
    if "-QI-" in name and not name.endswith("normal"):
        ref = index["clips"][name.replace("-QI-", "-F-")]
        pairs.append(clip["min_separation"] - ref["min_separation"])
assert len(pairs) == 18 and round(statistics.mean(pairs), 4) == 0.0033
assert len(checks) == 234
print(
    json.dumps(
        {
            "checked": len(checks),
            "examples": checks[::77],
            "delta": statistics.mean(pairs),
        }
    )
)
