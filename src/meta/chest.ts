import { CHESTS } from "../data/chests";
import type { ChestDef } from "../data/chests";
import { RARITIES } from "../data/equipment";
import type { Rarity } from "../data/equipment";
import { Rng } from "../sim/core/rng";
import { rarityRank, rollRarity } from "./items";
import { grantItem } from "./loot";
import type { ChestResult, SaveData } from "./types";

export const EPIC_RANK = RARITIES.indexOf("epic");

export const CHEST_COUNTS: readonly number[] = [1, 10];

export function chestCost(chestId: string, count: number): number {
  const c = CHESTS[chestId];
  if (!c) return 0;
  if (count === 1) return c.cost;
  if (count === 10) return c.cost10;
  return 0;
}

export function chestRates(chestId: string): { rarity: Rarity; rate: number }[] {
  const w = CHESTS[chestId]?.weights ?? [];
  let total = 0;
  for (let i = 0; i < RARITIES.length; i++) total += Math.max(0, w[i] ?? 0);
  return RARITIES.map((rarity, i) => ({ rarity, rate: total > 0 ? Math.max(0, w[i] ?? 0) / total : 0 }));
}

export function chestPityLeft(d: Readonly<SaveData>, chestId: string): number {
  const c = CHESTS[chestId];
  if (!c) return 0;
  return Math.max(0, c.pityEpic - d.chest.sinceEpic);
}

function rollPity(rng: Rng, c: ChestDef): Rarity {
  const w = RARITIES.map((_, i) => (i >= EPIC_RANK ? Math.max(0, c.weights[i] ?? 0) : 0));
  if (w.every((x) => x <= 0)) return "epic";
  return rollRarity(rng, w);
}

export function openChest(d: SaveData, chestId: string, count: number): ChestResult {
  const c = CHESTS[chestId];
  if (!c) return { ok: false, reason: "notFound" };
  const cost = chestCost(chestId, count);
  if (cost <= 0) return { ok: false, reason: "badData" };
  if (d.crystal < cost) return { ok: false, reason: "notEnoughCrystal" };
  d.crystal -= cost;

  const rng = new Rng(d.lootSeed);
  const res: ChestResult & { ok: true } = { ok: true, items: [], salvaged: [] };
  let bestRank = -1;
  const guarantee = Math.max(0, Math.min(RARITIES.length - 1, Math.floor(c.tenGuarantee)));
  for (let i = 0; i < count; i++) {
    let rarity = d.chest.sinceEpic >= c.pityEpic ? rollPity(rng, c) : rollRarity(rng, c.weights);
    if (count === 10 && i === count - 1 && bestRank < guarantee && rarityRank(rarity) < guarantee) {
      rarity = RARITIES[guarantee] ?? rarity;
    }
    const rank = rarityRank(rarity);
    bestRank = Math.max(bestRank, rank);
    d.chest.opened++;
    d.chest.sinceEpic = rank >= EPIC_RANK ? 0 : d.chest.sinceEpic + 1;
    const got = grantItem(d, rng, rarity, false);
    if (got.salvagedGold === null) res.items.push(got.item);
    else res.salvaged.push({ item: got.item, gold: got.salvagedGold });
  }
  d.lootSeed = rng.getState();
  return res;
}
