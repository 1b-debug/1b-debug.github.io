"""Development counts only. Never write sensor samples, geometry or labels."""

import argparse
import gzip
import json
from pathlib import Path

from export import OUT, sha, write

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path)
args = parser.parse_args()
modes = {
    "clean": ("1.0", "1.0"),
    "dark": ("0.25", "1.0"),
    "sparse": ("1.0", "0.25"),
    "joint": ("0.25", "0.25"),
}
records = {}
versions = set()
for mode, levels in modes.items():
    series = {}
    for method in ("F", "QI"):
        root = args.folder / mode / method
        info = json.loads((root / "result.json").read_bytes())
        key = info["key"]
        assert (key["sequence"], key["partition"], key["condition"], key["method"]) == (
            "0000",
            "development",
            mode,
            method,
        )
        versions.add((key["cache"], key["source"]["study"]))
        [path] = [name for name in info["hashes"] if name.endswith("/tracks.jsonl.gz")]
        digest = sha(root / path)
        assert digest == info["hashes"][path]
        values = []
        with gzip.open(root / path) as stream:
            for i, line in enumerate(stream):
                r = json.loads(line)
                inp = r["input"]
                assert i == r["frame"] and r["t"] == i / 10
                assert (inp["gain"], inp["density"]) == levels
                values.append(
                    [
                        int(inp["camera_count"]),
                        len(inp["lidar_indices"]),
                        len(r["visible"]),
                    ]
                )
        assert len(values) == 154
        series[method] = {"digest": digest, "values": values}
    assert all(
        a[:2] == b[:2]
        for a, b in zip(series["F"]["values"], series["QI"]["values"], strict=True)
    )
    records[mode] = series
assert len(versions) == 1
cache, study = versions.pop()
write(
    OUT / "counts.json",
    {"sequence": "0000", "cache": cache, "study": study, "series": records},
)
