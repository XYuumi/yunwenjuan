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
        r"(?:[\w-]+\.py|public/[\w-]+\.(?:css|js|svg)|public/(?:index\.html|questions\.json)"
        r"|tests/[\w-]+\.(?:py|cjs)|docs/1\.13\.0-改版计划\.md|\.github/workflows/source\.yml"
        r"|LICENSE|README\.md|\.gitignore|\.gitattributes|启动网站\.cmd|(?:Lucide|QR)-LICENSE\.txt|digits(?:-en)?\.bin)",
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
assets = re.findall(r'(?:src|href)="/([^"?]+\.(?:css|js|svg))', html)
missing = sorted({"public/" + asset for asset in assets} - set(tracked))
if missing:
    raise SystemExit(f"Missing assets: {missing}")
forms = json.loads((public / "questions.json").read_text("utf-8"))
for key, count in (("tourist", 21), ("operator", 18)):
    if sum(len(step["questions"]) for step in forms[key]["steps"]) != count:
        raise SystemExit(f"Unexpected question count for {key}")
print("PASS source checks, static assets and survey schemas")
