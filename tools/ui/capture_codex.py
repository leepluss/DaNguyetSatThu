import argparse
import base64
import io
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CHROME = os.environ.get("CHROME", r"C:\Program Files\Google\Chrome\Application\chrome.exe")
ROOT = Path(__file__).resolve().parents[2]
TMP = Path(os.environ.get("NST_TMP", Path(tempfile.gettempdir()) / "nst-codex"))


def capture(arch: str, port: str, size: int, extra: str) -> tuple[str, bytes | None, str]:
    url = f"http://localhost:{port}/src/render/dev/portraitShot.html?who=enemy&arch={arch}&size={size}"
    if extra:
        url += "&" + extra.lstrip("&")
    TMP.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TMP, prefix=f"chrome_{arch}_", ignore_cleanup_errors=True) as profile:
        dom = subprocess.run(
            [CHROME, "--headless=new", "--enable-unsafe-swiftshader", f"--user-data-dir={profile}",
             "--window-size=800,800", "--hide-scrollbars", "--virtual-time-budget=90000", "--dump-dom", url],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=400,
        ).stdout
    m = re.search(r'<textarea id="shot"([^>]*)>(.*?)</textarea>', dom, re.S)
    info = ""
    if m:
        im = re.search(r'data-info="([^"]*)"', m.group(1))
        info = im.group(1).replace("&quot;", '"') if im else ""
    if not m or not m.group(2).startswith("data:image/webp"):
        return arch, None, info or "không thấy ảnh (trang chưa chạy xong hoặc lỗi)"
    return arch, base64.b64decode(m.group(2).split(",", 1)[1]), info


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", default="5180")
    ap.add_argument("--only", default="")
    ap.add_argument("--out", default=str(ROOT / "public" / "assets" / "codex"))
    ap.add_argument("--sheet", default=str(TMP / "codex_sheet.jpg"))
    ap.add_argument("--q", default="")
    ap.add_argument("--size", type=int, default=384)
    ap.add_argument("--jobs", type=int, default=3)
    a = ap.parse_args()

    manifest = json.loads((ROOT / "public" / "assets" / "enemies" / "manifest.json").read_text(encoding="utf-8"))
    archs = list(manifest["archetypes"].keys())
    if a.only:
        want = [x.strip() for x in a.only.split(",") if x.strip()]
        archs = [x for x in archs if x in want]
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    shots: list[tuple[str, bytes]] = []
    with ThreadPoolExecutor(max_workers=max(1, a.jobs)) as pool:
        for arch, data, info in pool.map(lambda x: capture(x, a.port, a.size, a.q), archs):
            if data is None:
                print(f"LỖI {arch}: {info}")
                continue
            (out / f"{arch}.webp").write_bytes(data)
            shots.append((arch, data))
            print(f"{arch}: {len(data) // 1024} KB {info}")

    if shots and a.sheet:
        from PIL import Image, ImageDraw

        cell = 220
        cols = 5
        rows = (len(shots) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * cell, rows * (cell + 18)), (12, 12, 16))
        d = ImageDraw.Draw(sheet)
        for i, (arch, data) in enumerate(shots):
            im = Image.open(io.BytesIO(data)).convert("RGB").resize((cell, cell), Image.LANCZOS)
            x, y = (i % cols) * cell, (i // cols) * (cell + 18)
            sheet.paste(im, (x, y))
            d.text((x + 6, y + cell + 3), arch, fill=(230, 220, 200))
        Path(a.sheet).parent.mkdir(parents=True, exist_ok=True)
        sheet.save(a.sheet, quality=90)
        print(a.sheet)


if __name__ == "__main__":
    main()
