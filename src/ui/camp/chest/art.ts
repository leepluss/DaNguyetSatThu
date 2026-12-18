import { CAMP_ICONS } from "../campIcons";

export type ChestArtKind = "closed" | "open";

const BASE = import.meta.env.BASE_URL ?? "/";

export function chestArtUrl(kind: ChestArtKind): string {
  const path = `${BASE}assets/ui/chest_${kind}.webp`;
  try {
    return new URL(path, document.baseURI).href;
  } catch {
    return path;
  }
}

let ready: Promise<boolean> | null = null;

export function loadChestArt(): Promise<boolean> {
  if (ready) return ready;
  const one = (kind: ChestArtKind): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      if (typeof Image === "undefined") {
        resolve(false);
        return;
      }
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = chestArtUrl(kind);
    });
  ready = Promise.all([one("closed"), one("open")]).then(([closed]) => closed);
  return ready;
}

const EMBERS = 7;

export function chestStageHtml(extraClass = ""): string {
  let embers = "";
  for (let i = 0; i < EMBERS; i++) {
    const x = ((i * 37) % 90) + 5;
    const d = (2.6 + ((i * 0.73) % 1.8)).toFixed(2);
    const delay = ((i * 0.61) % 3).toFixed(2);
    embers += `<i style="--ex:${x}%;--ed:${d}s;--edl:-${delay}s"></i>`;
  }
  return `<div class="nst-ch-stage ${extraClass}">
      <i class="nst-ch-rays" aria-hidden="true"></i>
      <i class="nst-ch-halo" aria-hidden="true"></i>
      <i class="nst-ch-pedestal" aria-hidden="true"></i>
      <div class="nst-ch-box">
        <img class="nst-ch-img closed" alt="" draggable="false" src="${chestArtUrl("closed")}">
        <img class="nst-ch-img open" alt="" draggable="false" src="${chestArtUrl("open")}">
        <span class="nst-ch-fallback" aria-hidden="true">${CAMP_ICONS.chestMoon}</span>
      </div>
      <span class="nst-ch-embers" aria-hidden="true">${embers}</span>
    </div>`;
}

export function setStageGlow(stage: HTMLElement, hex: string): void {
  stage.style.setProperty("--glow", hex);
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m || !m[1]) return;
  const n = parseInt(m[1], 16);
  stage.style.setProperty("--glow-soft", `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, 0.45)`);
}

export function mountChestArt(stage: HTMLElement): void {
  void loadChestArt().then((ok) => {
    if (ok) stage.classList.add("has-art");
  });
}
