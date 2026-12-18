import { getHeroStats } from "../../data/heroes";
import { computeMods, getReward, MEND_HEAL_PCT, REWARD_LIST, rewardRequirementsMet } from "../../data/rewards";
import type { RewardDef } from "../../data/rewards";
import type { PlayerEntity } from "../core/entity";
import type { HealSource } from "../core/events";
import type { Rng } from "../core/rng";
import type { World } from "../core/world";
import type { RewardChoice, RunPlayerState } from "./runState";

export const MEND_ID = "mend";

export const OFFER_SIZE = 3;

export function rollRewardChoices(
  rng: Rng,
  rp: RunPlayerState,
  rare: boolean,
  count = OFFER_SIZE,
): RewardChoice[] {
  const pool: RewardDef[] = [];
  for (const r of REWARD_LIST) {
    if (!r.instant && r.weight > 0 && (rp.rewards[r.id] ?? 0) < r.maxLevel && rewardRequirementsMet(r, rp.rewards)) pool.push(r);
  }
  const step = rare ? 2 : 1;
  const out: RewardChoice[] = [];
  while (out.length < count && pool.length > 0) {
    let total = 0;
    for (const r of pool) total += r.weight;
    let x = rng.next() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      x -= pool[i]!.weight;
      if (x < 0) {
        idx = i;
        break;
      }
    }
    const r = pool.splice(idx, 1)[0]!;
    const cur = rp.rewards[r.id] ?? 0;
    out.push({ rewardId: r.id, level: Math.min(cur + step, r.maxLevel) });
  }
  while (out.length < count) out.push({ rewardId: MEND_ID, level: 1 });
  return out;
}

export function healPlayer(world: World, p: PlayerEntity, amount: number, source: HealSource): number {
  if (p.action === "dead" || !world.isLive(p)) return 0;
  const actual = Math.min(Math.max(0, amount), p.maxHp - p.hp);
  if (!(actual > 0)) return 0;
  p.hp += actual;
  if (p.hp + p.rallyHp > p.maxHp) p.rallyHp = p.maxHp - p.hp;
  world.emit({ type: "heal", tick: world.tick, id: p.id, amount: actual, source });
  return actual;
}

export function refreshPlayerMods(p: PlayerEntity, rp: RunPlayerState): void {
  const mods = computeMods(rp.rewards, rp.bonus);
  p.mods = mods;
  const newMax = getHeroStats(p.heroId).maxHp + mods.maxHpAdd;
  const gain = newMax - p.maxHp;
  p.maxHp = newMax;
  if (gain > 0 && p.action !== "dead") p.hp += gain;
  if (p.hp > p.maxHp) p.hp = p.maxHp;
}

export function applyReward(
  world: World,
  p: PlayerEntity,
  rp: RunPlayerState,
  rewardId: string,
  level: number,
): boolean {
  const def = getReward(rewardId);
  if (!def) return false;
  let lv = 1;
  if (def.instant) {
    if (def.id === MEND_ID) healPlayer(world, p, Math.round(MEND_HEAL_PCT * p.maxHp), "reward");
  } else {
    lv = Math.max(1, Math.min(Math.floor(level), def.maxLevel));
    rp.rewards[def.id] = lv;
    if (!rp.order.includes(def.id)) rp.order.push(def.id);
    refreshPlayerMods(p, rp);
  }
  world.emit({
    type: "rewardPicked",
    tick: world.tick,
    playerId: p.playerId,
    entityId: p.id,
    rewardId: def.id,
    level: lv,
  });
  return true;
}
