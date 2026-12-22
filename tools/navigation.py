"""从导航仓库的公开回放生成办公室三维轨迹，核对原场景平面尺寸。"""
from pathlib import Path
import hashlib
import json

root = Path(__file__).resolve().parents[1]
source = (root.parent / "autonomous-robot-navigation/media/replay.json").read_bytes()
payload = json.loads(source)
geometry = json.loads((root / "tools/m01-geometry.json").read_bytes())
assert [[g[k] for k in ("name","x","y","w","d")] for g in geometry] == payload["blocks"]
runs = payload["runs"]
assert [r["id"].split("fixed-")[1] for r in runs] == ["navfn-mppi","rrt-mppi","navfn-dwb"]
assert [r["reached"] for r in runs] == [True,True,False]
series = []
for r in runs:
    assert r["id"].startswith("plan-101-M01-standard-clean-fixed-")
    points = [[t,x,y,yaw] for t,_,x,y,yaw in r["poses"]]
    assert points[0][0] == 0 and points[-1][0] == r["duration"]
    assert all(b[0]>a[0] for a,b in zip(points,points[1:]))
    series.append(dict(id=r["id"],result=r["result"],points=points))
start, end = payload["route"]
result = dict(version=payload["commit"],origin=start[:2],goal=end[:2],geometry=geometry,
              sha256=hashlib.sha256(source).hexdigest(),runs=series)
(root / "data/m01.json").write_bytes(json.dumps(result,separators=(",",":"),allow_nan=False).encode())
