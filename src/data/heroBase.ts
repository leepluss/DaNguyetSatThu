import { DEFAULT_HERO, getHeroStats } from "./heroes";
import { STAT_CAPS, STAT_KEYS, type StatKey, type StatSheet } from "./metaStats";
import { REWARD_TUNING } from "./rewards";

export function heroBaseStats(heroId: string = DEFAULT_HERO): Record<StatKey, number> {
  const h = getHeroStats(heroId);
  return {
    hp: h.maxHp,
    dmgPct: 100,
    critPct: h.critChance * 100,
    critDmgPct: h.critMultiplier * 100,
    drPct: 0,
    gaugePct: 100,
    movePct: 100,
    killHeal: 0,
    roomHealPct: REWARD_TUNING.healOnRoomClearPct * 100,
    goldPct: 100,
  };
}

export interface StatTotal {
  key: StatKey;
  base: number;
  gear: number;
  sigil: number;
  bonus: number;
  capped: boolean;
  total: number;
}

export function statTotals(gear: StatSheet, sigil: StatSheet, heroId: string = DEFAULT_HERO): StatTotal[] {
  const base = heroBaseStats(heroId);
  return STAT_KEYS.map((key) => {
    const g = gear[key] ?? 0;
    const s = sigil[key] ?? 0;
    const cap = STAT_CAPS[key];
    const raw = g + s;
    const bonus = cap === undefined ? raw : Math.min(raw, cap);
    return { key, base: base[key], gear: g, sigil: s, bonus, capped: cap !== undefined && raw > cap, total: base[key] + bonus };
  });
}

export const CORE_STATS: readonly StatKey[] = ["hp", "dmgPct", "critPct", "critDmgPct", "drPct", "movePct"];
