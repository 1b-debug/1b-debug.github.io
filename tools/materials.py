"""比对同级项目的发布清单、网站视频与跨仓文件链接。"""

import hashlib
import re
from pathlib import Path

site = Path(__file__).resolve().parents[1]
index = (site / "index.html").read_text(encoding="utf-8")
readme = (site / "README.md").read_text(encoding="utf-8")
links = set(re.findall(r'https://github.com/1b-debug/([\w.-]+)/blob/([\w.-]+)/([^"\s)]+)', index + readme))
def tag(repo):
    return "v1.0.0" if repo == "autonomous-robot-navigation" else "v1.1.0"

for repo, version, filename in sorted(links):
    assert version == tag(repo) and (site.parent / repo / filename).is_file(), (repo, version, filename)

videos = re.findall(r'\]\(media/([\w.-]+)\)\|\[([\w.-]+)\].*?\|`([\w./-]+)`\|', readme)
assert len(videos) == len(set(repo for _, repo, _ in videos)) == 6
for name, repo, source in videos:
    root = site.parent / repo
    manifest = (root / "CHANGELOG.md").read_text(encoding="utf-8")
    assert "## "+tag(repo) in manifest
    media = (site / "media" / name).read_bytes()
    assert media == (root / source).read_bytes(), name
    assert f'src="media/{name}"' in index and f'href="media/{name}" download' in index
    files = dict(re.findall(r'\]\(([^)]+)\) \| `([a-f0-9]{64})`', manifest))
    assert source in files and any(f.startswith("docs/") for f in files)
    for filename, digest in files.items():
        data = (root / filename).read_bytes()
        if filename.endswith(".md"):
            data = data.replace(b"\r\n", b"\n")
        assert hashlib.sha256(data).hexdigest() == digest, filename
        if filename != source:
            assert (repo, tag(repo), filename) in links, filename
    print(name, len(media), files[source])
print("本地跨仓文件入口", len(links))
