"""公开静态站点的离线发布检查，使用 Python 3.11。"""

import hashlib
import json
import statistics
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = root / "data"
index = json.loads((data / "index.json").read_bytes())
clips = index["clips"]
expected = {
    f"{scenario}-{seed}-{method}-{condition}"
    for scenario in ("brake", "merge")
    for seed in (101, 202, 303)
    for method in ("O", "F", "V", "QI")
    for condition in ("normal", "joint", "outage", "occlusion")
    if method != "O" or condition == "normal"
}
assert len(expected) == 78 and set(clips) == expected
assert {p.stem for p in data.glob("*.json")} == expected | {"index", "counts", "paired", "sequence", "m01"}
navigation = (data / "m01.json").read_bytes()
assert hashlib.sha256(navigation).hexdigest() == "3ced9bf6f8119639970d4f8545d25d2d725d4730e0d02728b4b9e21617b8ca89"
nav=json.loads(navigation)
assert nav["version"]=="b10bee0bda081258f7124c1eecff11d2b4ed7030"
assert [len(run["points"]) for run in nav["runs"]]==[139,119,559]
assert [run["result"] for run in nav["runs"]]==["SUCCEEDED","SUCCEEDED","UNKNOWN"]
assert nav["runs"][0]["points"][-1]==[13.713,2.28403,0.09238,-0.00836]
payload = (data / "sequence.json").read_bytes()
assert hashlib.sha256(payload).hexdigest() == "25e8b38e6da23fb1f768697e4dffbd981b13b54965f5b0f008052add5f0841a2"
real = json.loads(payload)
assert set(real) == {"joint-F", "joint-QI", "both20-F", "both20-F24"}
assert all(len(v["frames"]) == 51 for v in real.values())
assert real["joint-F"]["frames"][2][0] == [1,-9.707,39.202,0]
assert real["both20-F24"]["frames"][40][0][0] == 2
assert real["both20-F"]["frames"][42][0][0] == 12
paired = (data / "paired.json").read_bytes()
assert hashlib.sha256(paired).hexdigest() in (root / "paired.js").read_text(
    encoding="utf8"
)
scores = json.loads(paired)
changes = [
    statistics.mean(seq[k]["QI"] - seq[k]["F"] for k in scores["primary"])
    for seq in scores["hota"].values()
]
assert len(changes) == 7 and round(statistics.mean(changes), 3) == 0.157
assert sum(x > 0 for x in changes) == 3
totals = []
deltas = []
for k in sorted(expected):
    b = (data / (k + ".json")).read_bytes()
    totals.append(len(b))
    info = clips[k]
    assert hashlib.sha256(b).hexdigest() == info["digest"]
    frames = json.loads(b)
    assert len(frames) == info["n"] and all(
        r["t"] == i / 10 for i, r in enumerate(frames)
    )
    assert min(r["separation"] for r in frames) == info["min_separation"]
    if "-QI-" in k and not k.endswith("normal"):
        deltas.append(
            info["min_separation"] - clips[k.replace("-QI-", "-F-")]["min_separation"]
        )
assert len(deltas) == 18 and round(statistics.mean(deltas), 4) == 0.0033
counts = json.loads((data / "counts.json").read_bytes())
assert set(counts) == {"series", "cache", "study", "sequence"}
assert set(counts["series"]) == {"clean", "joint", "dark", "sparse"}
for series in counts["series"].values():
    assert set(series) == {"F", "QI"}
    for row in series.values():
        assert set(row) == {"digest", "values"} and len(row["values"]) == 154
        assert all(
            len(v) == 3 and all(type(i) is int and i >= 0 for i in v)
            for v in row["values"]
        )
for path in (
    "index.html",
    "style.css",
    "app.js",
    "counts.js",
    "replay.mp4",
    "contact.png",
):
    assert (root / path).stat().st_size > 0
print(
    "片段数",
    len(totals),
    "总字节数",
    sum(totals),
    "最大片段字节数",
    max(totals),
    "平均差值",
    statistics.mean(deltas),
)
