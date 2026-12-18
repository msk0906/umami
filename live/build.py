"""公開用のページを _site に作る（GitHub Pages 用。有料情報の data/ は使わない）。"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "sheets" / "2026-12-20-asahihai.html"
OUT = ROOT / "_site"

page = SHEET.read_text(encoding="utf-8")
for old, new in (
    ("<title>", '<meta name="robots" content="noindex">\n<title>'),   # 検索結果に出にくくする
    ("</body>", '<script src="jma.js"></script>\n<script src="live.js"></script>\n</body>'),
):
    assert page.count(old) == 1, old
    page = page.replace(old, new)

shutil.rmtree(OUT, ignore_errors=True)
OUT.mkdir()
(OUT / "index.html").write_text(page, encoding="utf-8", newline="\n")
for name in ("jma.js", "live.js"):
    shutil.copy(ROOT / "live" / name, OUT / name)
print("作成:", sorted(p.name for p in OUT.iterdir()))
