import sys
from pathlib import Path

import numpy as np
from PIL import Image

GRID = 4
CELL = 256
BLACK_CUT = 12.0
QUALITY = 88


def gray(path: Path) -> np.ndarray:
    a = np.asarray(Image.open(path).convert("L")).astype(np.float32)
    return np.clip((a - BLACK_CUT) / (255.0 - BLACK_CUT), 0.0, 1.0)


def split(src: np.ndarray, n: int) -> list[np.ndarray]:
    h, w = src.shape
    out = []
    for r in range(n):
        for c in range(n):
            cell = src[round(r * h / n):round((r + 1) * h / n), round(c * w / n):round((c + 1) * w / n)].copy()
            m = max(2, int(min(cell.shape) * 0.012))
            cell[:m, :] = 0
            cell[-m:, :] = 0
            cell[:, :m] = 0
            cell[:, -m:] = 0
            out.append(cell)
    return out


def feather_mask(size: int, frac: float) -> np.ndarray:
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    edge = np.minimum.reduce([xx, yy, size - 1 - xx, size - 1 - yy]) / (size * frac)
    return np.clip(edge, 0, 1) ** 2


FEATHER = feather_mask(CELL, 0.045)


def bbox(cell: np.ndarray, thr: float = 0.05) -> tuple[int, int, int, int] | None:
    ys, xs = np.nonzero(cell > thr)
    if len(ys) == 0:
        return None
    return int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())


def resize(a: np.ndarray, scale: float) -> Image.Image:
    img = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    nw, nh = max(1, round(a.shape[1] * scale)), max(1, round(a.shape[0] * scale))
    return img.resize((nw, nh), Image.LANCZOS)


def place(img: Image.Image, ox: float, oy: float) -> np.ndarray:
    canvas = Image.new("L", (CELL, CELL), 0)
    canvas.paste(img, (round(ox), round(oy)))
    return np.asarray(canvas).astype(np.float32) / 255.0 * FEATHER


def flipbook(src: np.ndarray, anchor: str) -> list[np.ndarray]:
    cells = split(src, GRID)
    info = []
    for cell in cells:
        b = bbox(cell)
        if b is None:
            info.append(None)
            continue
        ys, xs = np.nonzero(cell > 0.02)
        wts = cell[ys, xs]
        cx = float((xs * wts).sum() / wts.sum())
        cy = float((ys * wts).sum() / wts.sum())
        rows = (cell > 0.08).sum(axis=1)
        solid = np.nonzero(rows > max(3, rows.max() * 0.08))[0]
        bottom = int(solid.max()) if len(solid) else b[1]
        info.append((b, cx, cy, bottom))
    if anchor == "center":
        reach = max(max(abs(i[0][2] - i[1]), abs(i[0][3] - i[1]), abs(i[0][0] - i[2]), abs(i[0][1] - i[2])) for i in info if i)
        scale = CELL * 0.46 / reach
    else:
        tall = max(i[3] - i[0][0] for i in info if i)
        half = max(max(abs(i[0][2] - i[1]), abs(i[0][3] - i[1])) for i in info if i)
        scale = min(CELL * 0.92 / tall, CELL * 0.47 / half)
    out = []
    for cell, i in zip(cells, info):
        if i is None:
            out.append(np.zeros((CELL, CELL), np.float32))
            continue
        b, cx, cy, bottom = i
        img = resize(cell, scale)
        if anchor == "center":
            out.append(place(img, CELL / 2 - cx * scale, CELL / 2 - cy * scale))
        else:
            out.append(place(img, CELL / 2 - cx * scale, CELL * 0.975 - bottom * scale))
    return out


def prop(cell: np.ndarray, rotate: float = 0.0, fill: float = 0.9, levels: tuple[float, float] = (0.0, 1.0)) -> np.ndarray:
    lo, hi = levels
    cell = np.clip((cell - lo) / (hi - lo), 0, 1)
    img = Image.fromarray((cell * 255).astype(np.uint8))
    if rotate:
        img = img.rotate(rotate, resample=Image.BICUBIC, expand=True)
    a = np.asarray(img).astype(np.float32) / 255.0
    b = bbox(a, 0.04)
    if b is None:
        return np.zeros((CELL, CELL), np.float32)
    y0, y1, x0, x1 = b
    a = a[y0:y1 + 1, x0:x1 + 1]
    scale = CELL * fill / max(a.shape)
    r = resize(a, scale)
    return place(r, (CELL - r.size[0]) / 2, (CELL - r.size[1]) / 2)


def page(cells: list[np.ndarray]) -> np.ndarray:
    out = np.zeros((CELL * GRID, CELL * GRID), np.float32)
    for i, c in enumerate(cells[:GRID * GRID]):
        r, k = divmod(i, GRID)
        out[r * CELL:(r + 1) * CELL, k * CELL:(k + 1) * CELL] = c
    return out


def save(a: np.ndarray, path: Path) -> None:
    img = Image.fromarray(np.clip(a * 255.0 + 0.5, 0, 255).astype(np.uint8))
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "WEBP", quality=QUALITY, method=6)
    print(f"ghi {path} {img.size[0]}x{img.size[1]} {path.stat().st_size // 1024} KB")


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    src = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / "public" / "assets" / "vfx"
    save(page(flipbook(gray(src / "burst.png"), "center")), out / "fx_burst.webp")
    save(page(flipbook(gray(src / "smoke.png"), "center")), out / "fx_smoke.webp")
    save(page(flipbook(gray(src / "splash.png"), "bottom")), out / "fx_splash.webp")
    save(page(flipbook(gray(src / "crystal.png"), "bottom")), out / "fx_crystal.webp")

    weapons = split(gray(src / "weapons.png"), 2)
    debris = split(gray(src / "debris.png"), 2)
    singles = split(gray(src / "singles.png"), 2)
    cells = [
        prop(weapons[0], -45, 0.96),
        prop(weapons[1], -45, 0.98),
        prop(weapons[2], -50, 0.96),
        prop(weapons[3], 0, 0.9),
        prop(debris[0], 0, 0.9),
        prop(debris[1], 0, 0.9),
        prop(debris[2], 0, 0.9),
        prop(debris[3], 0, 0.9),
        prop(singles[0], 0, 0.96),
        prop(singles[1], 0, 0.98, (0.1, 0.9)),
        prop(singles[2], 0, 0.94),
        prop(singles[3], 0, 0.96),
    ]
    save(page(cells), out / "fx_props.webp")


if __name__ == "__main__":
    main()
