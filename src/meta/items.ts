import { EQUIPS, EQUIP_LIST, EQUIP_SLOTS, EQUIP_TUNING, RARITIES, RARITY, SUB_STATS } from "../data/equipment";
import type { EquipDef, EquipSlot, ItemInstance, Rarity } from "../data/equipment";
import { STAT_INFO, addSheet, sheetPower } from "../data/metaStats";
import type { StatKey, StatSheet } from "../data/metaStats";
import type { Rng } from "../sim/core/rng";

export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

export function itemDef(item: ItemInstance): EquipDef | undefined {
  return EQUIPS[item.defId];
}

export function itemSlot(item: ItemInstance): EquipSlot | undefined {
  return EQUIPS[item.defId]?.slot;
}

export function maxLevelOf(rarity: Rarity): number {
  return RARITY[rarity].maxLevel;
}

export function rarityRank(rarity: Rarity): number {
  return RARITIES.indexOf(rarity);
}

export function itemSheet(item: ItemInstance, level: number = item.level): StatSheet {
  const sheet: StatSheet = {};
  const def = EQUIPS[item.defId];
  const r = RARITY[item.rarity];
  if (!def || !r) return sheet;
  const lv = Math.max(1, Math.min(r.maxLevel, Math.floor(level)));
  const main = def.main;
  sheet[main.stat] = (sheet[main.stat] ?? 0) + (main.base + main.perLevel * (lv - 1)) * r.statMul;
  if (def.second) {
    const s = def.second;
    sheet[s.stat] = (sheet[s.stat] ?? 0) + (s.base + s.perLevel * (lv - 1)) * r.statMul;
  }
  for (const sub of item.subs) sheet[sub.stat] = (sheet[sub.stat] ?? 0) + sub.value;
  return sheet;
}

export function itemPower(item: ItemInstance, level: number = item.level): number {
  return sheetPower(itemSheet(item, level));
}

export function upgradeCostAt(rarity: Rarity, level: number): number {
  const r = RARITY[rarity];
  if (level >= r.maxLevel) return 0;
  const raw = EQUIP_TUNING.upgradeBase * Math.pow(level, EQUIP_TUNING.upgradeExp) * r.costMul;
  return Math.max(5, Math.round(raw / 5) * 5);
}

export function upgradeGoldBetween(rarity: Rarity, from: number, to: number = RARITY[rarity].maxLevel): number {
  let sum = 0;
  for (let l = Math.max(1, from); l < Math.min(to, RARITY[rarity].maxLevel); l++) sum += upgradeCostAt(rarity, l);
  return sum;
}

export function goldSpentOn(item: ItemInstance): number {
  return upgradeGoldBetween(item.rarity, 1, item.level);
}

export function goldToMax(item: ItemInstance): number {
  return upgradeGoldBetween(item.rarity, item.level);
}

export function salvageGold(item: ItemInstance): number {
  const r = RARITY[item.rarity];
  return Math.round(EQUIP_TUNING.salvageBase * r.costMul + EQUIP_TUNING.salvageRefund * goldSpentOn(item));
}

function weightedIndex(rng: Rng, weights: readonly number[]): number {
  let total = 0;
  for (const w of weights) total += Math.max(0, w);
  if (total <= 0) return 0;
  let x = rng.next() * total;
  for (let i = 0; i < weights.length; i++) {
    x -= Math.max(0, weights[i] ?? 0);
    if (x < 0) return i;
  }
  return weights.length - 1;
}

export function rollRarity(rng: Rng, row: readonly number[]): Rarity {
  return RARITIES[weightedIndex(rng, row)] ?? "common";
}

export function rollSubs(rng: Rng, def: EquipDef, rarity: Rarity): { stat: StatKey; value: number }[] {
  const r = RARITY[rarity];
  const banned = new Set<StatKey>([def.main.stat]);
  if (def.second) banned.add(def.second.stat);
  const pool = SUB_STATS.filter((s) => !banned.has(s.stat));
  const out: { stat: StatKey; value: number }[] = [];
  const [lo, hi] = EQUIP_TUNING.subRoll;
  while (out.length < r.subCount && pool.length > 0) {
    const i = weightedIndex(
      rng,
      pool.map((s) => s.weight),
    );
    const s = pool.splice(i, 1)[0];
    if (!s) break;
    out.push({ stat: s.stat, value: round2(s.value * r.statMul * rng.range(lo, hi)) });
  }
  return out;
}

export function rollItem(rng: Rng, uid: number, rarity: Rarity, defId?: string): ItemInstance {
  const def = (defId !== undefined ? EQUIPS[defId] : undefined) ?? rng.pick(EQUIP_LIST);
  return { uid, defId: def.id, rarity, level: 1, subs: rollSubs(rng, def, rarity) };
}

export function diffSheets(a: StatSheet, b: StatSheet): StatSheet {
  const out: StatSheet = {};
  addSheet(out, b);
  addSheet(out, a, -1);
  for (const k of Object.keys(out) as StatKey[]) {
    if (Math.abs(out[k] ?? 0) < 1e-9) delete out[k];
  }
  return out;
}

export interface ItemCompare {
  diff: StatSheet;
  powerDiff: number;
}

export function compareItems(current: ItemInstance | null | undefined, next: ItemInstance): ItemCompare {
  const a = current ? itemSheet(current) : {};
  const b = itemSheet(next);
  return { diff: diffSheets(a, b), powerDiff: sheetPower(b) - sheetPower(a) };
}

export function sortItems(items: readonly ItemInstance[]): ItemInstance[] {
  const slotRank = (it: ItemInstance): number => {
    const s = itemSlot(it);
    return s ? EQUIP_SLOTS.indexOf(s) : 99;
  };
  return [...items].sort(
    (a, b) =>
      slotRank(a) - slotRank(b) ||
      rarityRank(b.rarity) - rarityRank(a.rarity) ||
      b.level - a.level ||
      a.uid - b.uid,
  );
}

export function formatStat(key: StatKey, value: number): string {
  const info = STAT_INFO[key];
  const abs = Math.abs(value);
  const digits = abs >= 100 ? 0 : abs >= 1 || abs === 0 ? 1 : 2;
  let s = value.toFixed(digits);
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  return info.unit === "%" ? `${s}%` : s;
}
