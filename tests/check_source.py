"""Static checks for a checkout with no private workbooks or credentials."""
import json
import re
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[1]
public = root / "public"
tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=root).decode().split("\0")
for name in filter(None, tracked):
    if not re.fullmatch(
        r"(?:(?:server|launch)\.py|backend/(?:[a-z]+/)?[\w-]+\.py|public/(?:[a-z0-9]+/){1,2}[\w-]+\.(?:css|js|svg)|public/(?:index\.html|questions\.json|assets/logo\.png)"
        r"|tests/[\w-]+\.(?:py|cjs)|docs/[\w.\-]+\.md|docs/images/(?:team|wall|flow|wall-mobile|theme)\.png|\.github/workflows/source\.yml"
        r"|LICENSE|CHANGELOG\.md|README\.md|\.gitignore|\.gitattributes|启动网站\.cmd|licenses/(?:Lucide|QR)-LICENSE\.txt|backend/audio/digits(?:-en)?\.bin)",
        name,
    ):
        raise SystemExit(f"Unexpected tracked file, review before publishing: {name}")
    path = root / name
    if path.is_symlink():
        raise SystemExit(f"Unexpected symlink: {name}")
    if path.suffix == ".py":
        compile(path.read_bytes(), name, "exec")
    if path.suffix in {".js", ".cjs"}:
        subprocess.run(["node", "--check", str(path)], check=True)

html = (public / "index.html").read_text("utf-8")
assets = re.findall(r'(?:src|href)="/([^"?]+\.(?:css|js|svg|png))', html)
import sys
sys.path.insert(0, str(root))
from backend.platform.assets import PATHS
missing = sorted(set(assets) - PATHS.keys())
missing.extend(str(path) for path in PATHS.values() if path.relative_to(root).as_posix() not in tracked)
if missing:
    raise SystemExit(f"Missing assets: {missing}")
forms = json.loads((public / "questions.json").read_text("utf-8"))
for key, count in (("tourist", 21), ("operator", 18)):
    if sum(len(step["questions"]) for step in forms[key]["steps"]) != count:
        raise SystemExit(f"Unexpected question count for {key}")
readme = (root / "README.md").read_text("utf-8")
for path in re.findall(r'(?:href="|src="|\]\()([^")]+)', readme):
    if not path.startswith(("#", "https://", "http://")) and path.split("#")[0] not in tracked:
        raise SystemExit(f"Missing README link: {path}")
license_text = (root / "LICENSE").read_text("utf-8")
assert license_text.startswith("MIT License\n") and "MIT 许可证" in readme
assert "PolyForm" not in readme
print("PASS source checks, static assets, README links and survey schemas")
