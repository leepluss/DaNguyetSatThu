import "./art.css";
import { EQUIPS, EQUIP_SLOTS } from "../../data/equipment";

const BASE = import.meta.env.BASE_URL ?? "/";
const DIR = `${BASE}assets/ui/`;

type ArtKey = "items" | "glyphs" | "board" | "hero";

const FILES: Record<ArtKey, string> = {
  items: "equip_icons.webp",
  glyphs: "sigil_glyphs.webp",
  board: "sigil_board.webp",
  hero: "hero_ink.webp",
};

const ITEM_ROW: Record<string, number> = {
  moonSickles: 0,
  bloodFangs: 1,
  shardEdge: 2,
  shadeHood: 0,
  boneMask: 1,
  wardenHelm: 2,
  nightMail: 0,
  rootBark: 1,
  tideCoat: 2,
  clawWraps: 0,
  inkGrips: 1,
  shadowBinds: 2,
  silentSteps: 0,
  marshBoots: 1,
  crystalTreads: 2,
  moonShard: 0,
  debtCoin: 1,
  bellShard: 2,
};

const GLYPH_ORDER = [
  "core", "atk1", "atk2", "atk3", "atk4", "def1",
  "def2", "def3", "vit1", "vit2", "vit3", "rec1",
  "rec2", "rec3", "spc1", "spc2", "spc3",
];

let started = false;

export function preloadArt(): void {
  if (started || typeof document === "undefined") return;
  started = true;
  const root = document.documentElement;
  for (const key of Object.keys(FILES) as ArtKey[]) {
    const url = new URL(DIR + FILES[key], document.baseURI).href;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      root.style.setProperty(`--nst-art-${key}`, `url("${url}")`);
      root.classList.add(`nst-art-${key}`);
    };
    img.src = url;
  }
}

export function itemArtHtml(defId: string): string {
  preloadArt();
  const def = EQUIPS[defId];
  const row = ITEM_ROW[defId];
  if (!def || row === undefined) return "";
  const col = EQUIP_SLOTS.indexOf(def.slot);
  return `<i class="nst-art-item" style="--ax:${col};--ay:${row}" aria-hidden="true"></i>`;
}

export function glyphArtHtml(nodeId: string): string {
  preloadArt();
  const i = GLYPH_ORDER.indexOf(nodeId);
  if (i < 0) return "";
  return `<i class="nst-art-glyph" style="--gx:${i % 6};--gy:${Math.floor(i / 6)}" aria-hidden="true"></i>`;
}
