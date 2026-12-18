import { ECONOMY } from "../data/chapters";
import { DROP_TABLE } from "../data/equipment";
import type { ItemInstance, Rarity } from "../data/equipment";
import { STAGES } from "../data/stages";
import { Rng } from "../sim/core/rng";
import type { RunStats } from "../sim/run/runState";
import { rarityRank, rollItem, rollRarity, salvageGold } from "./items";
import { depthDropTierAdd, depthExtraItems, depthFirstClearCrystal, depthFirstClearShard, depthLootMul, normDepth } from "../data/depth";
import { bagFull, bossMemoryOf, depthCleared, depthUnlocked, elitesCleared, nextEliteMemory } from "./progress";
import { noteItem } from "./save";
import type { RunLoot, SaveData, StageRecord } from "./types";

export function emptyLoot(): RunLoot {
  return { gold: 0, shard: 0, crystal: 0, items: [], salvaged: [], newStars: [], firstClear: false, memories: [], depth: 0, depthFirst: false };
}

export function clampIndex(i: number, len: number): number {
  return Math.max(0, Math.min(len - 1, Math.floor(i)));
}

export function tierMul(dropTier: number): number {
  return 1 + dropTier * ECONOMY.tierBonus;
}

export function grantItem(
  d: SaveData,
  rng: Rng,
  rarity: Rarity,
  autoSalvage: boolean,
): { item: ItemInstance; salvagedGold: number | null } {
  const item = rollItem(rng, d.nextUid++, rarity);
  noteItem(d.codex, item);
  if (autoSalvage && bagFull(d)) {
    const g = salvageGold(item);
    d.gold += g;
    return { item, salvagedGold: g };
  }
  d.items.push(item);
  return { item, salvagedGold: null };
}

function rollDropRarity(rng: Rng, dropTier: number, minRarity: Rarity | null): Rarity {
  const row = DROP_TABLE[clampIndex(dropTier, DROP_TABLE.length)] ?? [1];
  const r = rollRarity(rng, row);
  return minRarity !== null && rarityRank(r) < rarityRank(minRarity) ? minRarity : r;
}

function addKills(d: SaveData, killsBy: Record<string, number> | undefined): void {
  if (!killsBy || typeof killsBy !== "object") return;
  for (const [k, v] of Object.entries(killsBy)) {
    if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) continue;
    d.codex.kills[k] = (d.codex.kills[k] ?? 0) + Math.floor(v);
  }
}

export function applyRun(
  d: SaveData,
  stageId: string,
  victory: boolean,
  stars: readonly boolean[],
  stats: RunStats,
  goldMul: number,
  depthIn = 0,
): RunLoot {
  const loot = emptyLoot();
  d.runs++;
  const stage = STAGES[stageId];
  if (!stage) return loot;
  const depth = Math.min(normDepth(depthIn), depthUnlocked(d, stageId));
  loot.depth = depth;

  const n = stage.stars.length;
  const prev = d.stages[stageId];
  const rec: StageRecord = prev
    ? { stars: [...prev.stars], clears: prev.clears, bestTicks: prev.bestTicks }
    : { stars: new Array<boolean>(n).fill(false), clears: 0, bestTicks: 0 };
  while (rec.stars.length < n) rec.stars.push(false);

  loot.firstClear = victory && rec.clears === 0;
  if (victory) {
    for (let i = 0; i < n; i++) {
      if (stars[i] === true && !rec.stars[i]) {
        rec.stars[i] = true;
        loot.newStars.push(i);
      }
    }
    rec.clears++;
    const t = Math.max(0, Math.floor(stats.ticks));
    if (t > 0 && (rec.bestTicks === 0 || t < rec.bestTicks)) rec.bestTicks = t;
  }
  d.stages[stageId] = rec;

  addKills(d, stats.killsBy);

  const kills = Math.max(0, stats.kills);
  const rooms = Math.max(0, Math.min(stage.rooms.length, stats.roomsCleared));
  const elites = elitesCleared(stage, rooms);
  const dropTier = stage.dropTier + depthDropTierAdd(depth);
  const tm = tierMul(stage.dropTier) * depthLootMul(depth);
  const goldRaw = kills * ECONOMY.goldPerKill + rooms * ECONOMY.goldPerRoom + (victory ? ECONOMY.goldVictory : 0);
  loot.gold = Math.max(0, Math.round(goldRaw * tm * goldMul));
  const shardRaw = elites * ECONOMY.shardPerElite + (victory ? ECONOMY.shardVictory : 0);
  loot.shard = Math.round(shardRaw * tm) + loot.newStars.length * ECONOMY.shardPerNewStar;
  const crystalRaw = elites * ECONOMY.crystalPerElite + (victory ? ECONOMY.crystalVictory : 0);
  loot.crystal = Math.round(crystalRaw * tm) + loot.newStars.length * ECONOMY.crystalPerNewStar;
  if (victory && depth > 0 && depth > depthCleared(d, stageId)) {
    d.depths[stageId] = depth;
    loot.depthFirst = true;
    loot.crystal += depthFirstClearCrystal(depth);
    loot.shard += depthFirstClearShard(depth);
  }
  d.gold += loot.gold;
  d.shard += loot.shard;
  d.crystal += loot.crystal;

  for (let i = 0; i < elites; i++) {
    const m = nextEliteMemory(d, stage.chapter);
    if (!m) break;
    d.codex.memories[m.id] = true;
    loot.memories.push(m.id);
  }
  if (victory) {
    const m = bossMemoryOf(stageId);
    if (m && d.codex.memories[m.id] !== true) {
      d.codex.memories[m.id] = true;
      loot.memories.push(m.id);
    }
  }

  const count = victory ? ECONOMY.itemsOnVictory + depthExtraItems(depth) : rooms >= ECONOMY.itemRoomsOnDefeat ? 1 : 0;
  if (count > 0) {
    const rng = new Rng(d.lootSeed);
    const fr = ECONOMY.firstClearRarity;
    const minFirst = loot.firstClear || loot.depthFirst ? (fr[clampIndex(dropTier, fr.length)] ?? null) : null;
    for (let i = 0; i < count; i++) {
      const rarity = rollDropRarity(rng, dropTier, i === 0 ? minFirst : null);
      const got = grantItem(d, rng, rarity, true);
      if (got.salvagedGold === null) loot.items.push(got.item);
      else loot.salvaged.push({ item: got.item, gold: got.salvagedGold });
    }
    d.lootSeed = rng.getState();
  }
  return loot;
}
