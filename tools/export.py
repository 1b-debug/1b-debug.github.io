"""Convert only the H4 box simulation into compact, independently checkable clips."""

import argparse
import gzip
import hashlib
import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "data"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read(path, checksum):
    if sha(path) != checksum:
        raise ValueError(f"Digest differs for {path.name}")
    return json.loads(path.read_bytes())


def write(path, obj):
    data = json.dumps(obj, separators=(",", ":"), allow_nan=False)
    path.write_text(data, encoding="utf-8")
    return sha(path)


def compact(r, index):
    if r["frame"] != index or r["t"] != index / 10 or r["hashes"]:
        raise ValueError("Unexpected time or raw sensor input")
    tracks = []
    for t in r["tracks"]:
        cov = t.get("covariance")
        variance = [cov[0][0], cov[1][1]] if cov else None
        tracks.append(
            {
                "id": t["id"],
                "state": t["status"],
                "x": t["x"],
                "variance": variance,
                "next": t["forecast"]["1.0"],
                "links": t.get("support", []),
                "recovered": t.get("recovered", False),
            }
        )
    obs = [
        {
            k: o[k]
            for k in ("sensor", "center", "dimensions", "bbox", "score", "quality")
        }
        for o in r["obs"]
    ]
    return {
        **{
            k: r[k]
            for k in ("t", "actor", "ego", "relative", "separation", "ttc", "plan")
        },
        "tracks": tracks,
        "obs": obs,
    }


def export(folder):
    status = json.loads((folder / "status.json").read_bytes())
    manifest = read(folder / "manifest.json", status["manifest"])
    results = read(folder / "results.json", status["results"])
    if manifest["raw"] or manifest["mode"] != "matrix" or len(results) != 78:
        raise ValueError("Only verified H4 matrix runs")
    OUT.mkdir(exist_ok=True)
    clips = {}
    for name, result in results.items():
        source = folder / f"{name}.jsonl.gz"
        if sha(source) != result["sha"]:
            raise ValueError(name)
        with gzip.open(source) as f:
            frames = [compact(json.loads(line), i) for i, line in enumerate(f)]
        if (
            len(frames) != result["n"]
            or min(f["separation"] for f in frames) != result["min_separation"]
        ):
            raise ValueError("Endpoint mismatch")
        digest = write(OUT / f"{name}.json", frames)
        clips[name] = {
            **{
                k: result[k]
                for k in ("sha", "n", "min_separation", "collision", "duration")
            },
            "digest": digest,
        }
    write(
        OUT / "index.json",
        {
            "version": 1,
            "status": status,
            "commits": manifest["repositories"],
            "clips": clips,
        },
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    export(parser.parse_args().folder)
