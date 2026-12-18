import { EQUIPS, EQUIP_SLOTS, RARITIES, RARITY, type EquipSlot, type ItemInstance, type Rarity } from "./equipment";

export interface LookPiece {
  id: string;
  rarity: Rarity;
  level: number;
}

export type HeroLook = Partial<Record<EquipSlot, LookPiece>>;

export interface EquippedSource {
  readonly items: readonly ItemInstance[];
  readonly equipped: Readonly<Record<EquipSlot, number | null>>;
}

export function lookFromSave(src: EquippedSource): HeroLook {
  const out: HeroLook = {};
  for (const slot of EQUIP_SLOTS) {
    const uid = src.equipped[slot];
    if (uid === null || uid === undefined) continue;
    const it = src.items.find((x) => x.uid === uid);
    if (!it || !EQUIPS[it.defId]) continue;
    out[slot] = { id: it.defId, rarity: it.rarity, level: it.level };
  }
  return out;
}

export function lookKey(look: HeroLook | null | undefined): string {
  if (!look) return "";
  let s = "";
  for (const slot of EQUIP_SLOTS) {
    const p = look[slot];
    s += p ? `${p.id}:${p.rarity}:${p.level};` : "-;";
  }
  return s;
}

export function sanitizeLook(raw: unknown): HeroLook {
  const out: HeroLook = {};
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  for (const slot of EQUIP_SLOTS) {
    const p = r[slot] as Partial<LookPiece> | undefined;
    if (!p || typeof p !== "object" || typeof p.id !== "string") continue;
    const def = EQUIPS[p.id];
    if (!def || def.slot !== slot) continue;
    const rarity = RARITIES.includes(p.rarity as Rarity) ? (p.rarity as Rarity) : "common";
    const lv = Math.floor(Number(p.level));
    const level = Math.max(1, Math.min(RARITY[rarity].maxLevel, Number.isFinite(lv) ? lv : 1));
    out[slot] = { id: p.id, rarity, level };
  }
  return out;
}

export const GLOW_TUNING = {
  rarityBase: { common: 0, fine: 0.14, rare: 0.3, epic: 0.48, legend: 0.66 } as Record<Rarity, number>,
  perLevel: 0.012,
  tiers: [0.1, 0.3, 0.5, 0.75, 0.95],
};

export const GLOW_TIER_MAX = GLOW_TUNING.tiers.length;

export function glowLevel(rarity: Rarity, level: number): number {
  const v = GLOW_TUNING.rarityBase[rarity] + Math.max(0, level - 1) * GLOW_TUNING.perLevel;
  return Math.max(0, Math.min(1, v));
}

export function glowTier(glow: number): number {
  let t = 0;
  for (const th of GLOW_TUNING.tiers) if (glow >= th - 1e-9) t++;
  return t;
}

export function pieceGlow(p: LookPiece | null | undefined): { glow: number; tier: number } {
  if (!p) return { glow: 0, tier: 0 };
  const glow = glowLevel(p.rarity, p.level);
  return { glow, tier: glowTier(glow) };
}

export function nextGlowLevel(rarity: Rarity, level: number): { level: number; tier: number } | null {
  const cur = glowTier(glowLevel(rarity, level));
  if (cur >= GLOW_TIER_MAX) return null;
  for (let lv = level + 1; lv <= RARITY[rarity].maxLevel; lv++) {
    const t = glowTier(glowLevel(rarity, lv));
    if (t > cur) return { level: lv, tier: t };
  }
  return null;
}

export type Hex = string;

export interface WeaponStyle {
  tint: Hex;
  glow: Hex;
  core: Hex;
  palette: string;
  motes: "moon" | "ember" | "shard";
}

export const WEAPON_STYLE: Record<string, WeaponStyle> = {
  moonSickles: { tint: "#c9d3ec", glow: "#9fc4ff", core: "#f2f6ff", palette: "moon", motes: "moon" },
  bloodFangs: { tint: "#d9a3a3", glow: "#ff2a36", core: "#ffc2a8", palette: "blood", motes: "ember" },
  shardEdge: { tint: "#a9e6e0", glow: "#2fe6d2", core: "#d8fff8", palette: "crystal", motes: "shard" },
};

export interface ArmorStyle {
  dye: Hex;
  trim: Hex;
}

export const ARMOR_STYLE: Record<string, ArmorStyle> = {
  nightMail: { dye: "#3b2d52", trim: "#a48cff" },
  rootBark: { dye: "#8a5a2a", trim: "#e0b060" },
  tideCoat: { dye: "#1d6a74", trim: "#62e8ee" },
};

export interface HelmStyle {
  hair: Hex;
  glow: Hex;
}

export const HELM_STYLE: Record<string, HelmStyle> = {
  shadeHood: { hair: "#5a3486", glow: "#b48cff" },
  boneMask: { hair: "#f0d79a", glow: "#ffe2a0" },
  wardenHelm: { hair: "#6f95c8", glow: "#9fd4ff" },
};

export const GLOVE_STYLE: Record<string, { accent: "claw" | "ink" | "shade"; color: Hex }> = {
  clawWraps: { accent: "claw", color: "#ffd0b0" },
  inkGrips: { accent: "ink", color: "#1a1420" },
  shadowBinds: { accent: "shade", color: "#7a3cb0" },
};

export const BOOT_STYLE: Record<string, { print: "hush" | "mud" | "crystal"; color: Hex }> = {
  silentSteps: { print: "hush", color: "#8a7ab8" },
  marshBoots: { print: "mud", color: "#3a2c1c" },
  crystalTreads: { print: "crystal", color: "#3fe8d8" },
};

export const CHARM_STYLE: Record<string, { shape: "crescent" | "coin" | "bell"; color: Hex; glow: Hex }> = {
  moonShard: { shape: "crescent", color: "#dfe4f2", glow: "#bcd2ff" },
  debtCoin: { shape: "coin", color: "#b8862e", glow: "#ffcc66" },
  bellShard: { shape: "bell", color: "#4f8a7a", glow: "#7af0d8" },
};

export function hexRgb(hex: Hex): { r: number; g: number; b: number } {
  const v = Number.parseInt(hex.replace("#", ""), 16);
  return { r: ((v >> 16) & 255) / 255, g: ((v >> 8) & 255) / 255, b: (v & 255) / 255 };
}
