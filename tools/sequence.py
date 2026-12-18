"""Export only local Car tracker predictions for two prespecified cases, never sensor or GT data."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("runs", type=Path)
p.add_argument("--verify", action="store_true")
args = p.parse_args()
root = args.runs / "evaluation/0010"
out = Path(__file__).resolve().parents[1] / "data/sequence.json"
payload = {}
for condition, method in [("joint","F"),("joint","QI"),("both20","F"),("both20","F24")]:
    folder = root / condition / method
    receipt = json.loads((folder / "result.json").read_bytes())
    name, = [k for k in receipt["hashes"] if k.endswith("tracks.jsonl.gz")]
    path = folder / name
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    assert digest == receipt["hashes"][name]
    with gzip.open(path) as stream:
        rows = list(map(json.loads,stream))
    assert len(rows)==294
    frames = []
    for i,r in enumerate(rows[:51]):
        assert r["frame"] == i
        frame = []
        for tr in r["tracks"]:
            x,_,z = tr["center"]
            if tr["category"]=="Car" and abs(x)<=16 and 0<=z<=50:
                frame.append([tr["id"],round(x,3),round(z,3),tr["misses"]])
        frames.append(frame)
    payload[condition+"-"+method] = dict(sha256=digest,frames=frames)
if args.verify:
    assert json.loads(out.read_bytes())==payload
else:
    with out.open("x") as f:
        json.dump(payload,f,allow_nan=False,separators=(",",":"))
print("204 prediction frames checked",hashlib.sha256(out.read_bytes()).hexdigest())
