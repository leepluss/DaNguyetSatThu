import { getEnemyStats } from "../../data/enemies";
import { getHeroStats } from "../../data/heroes";
import { COMBAT } from "../../data/moves";
import { secondsToTicks } from "../core/constants";
import type { EnemyEntity, EntityId, PlayerEntity } from "../core/entity";
import type { World } from "../core/world";
import {
  comboTier,
  hasSuperArmor,
  isPlayerInvulnerable,
  maxDashCharges,
  setAction,
  tierValue,
} from "../player/state";
import { placeHazard } from "../enemy/attackEffects";
import { releaseToken, setEnemyState } from "../enemy/enemyState";
import { onPlayerHurt, rallyOnHit } from "../run/recovery";
import { cosDeg } from "../core/vec";
import { REWARD_TUNING } from "../../data/rewards";
import type { PlayerMods } from "../../data/rewards";
import type { HealSource } from "../core/events";
import { addHazard } from "../run/hazards";
import { applyPoison, applySlow } from "./status";

export interface EnemyHitSpec {
  moveId: string;
  damage: number;
  knockback: number;
  stagger: number;
  hitstop: number;
  weight: 0 | 1 | 2;
  gauge: number;
  markBonus: number;
  dirX: number;
  dirZ: number;
}

export const hitSpec: EnemyHitSpec = {
  moveId: "",
  damage: 0,
  knockback: 0,
  stagger: 0,
  hitstop: 0,
  weight: 0,
  gauge: 0,
  markBonus: 0,
  dirX: 0,
  dirZ: 0,
};

export function hitEnemy(
  world: World,
  attacker: PlayerEntity | undefined,
  sourceId: EntityId,
  ox: number,
  oz: number,
  target: EnemyEntity,
  spec: EnemyHitSpec,
): number {
  if (target.state === "spawn" || !world.isLive(target)) return -1;
  const stats = getEnemyStats(target.archetype);

  let dirX = spec.dirX;
  let dirZ = spec.dirZ;
  if (dirX === 0 && dirZ === 0) {
    const dx = target.x - ox;
    const dz = target.z - oz;
    const l = Math.sqrt(dx * dx + dz * dz);
    if (l > 1e-6) {
      dirX = dx / l;
      dirZ = dz / l;
    } else {
      dirX = target.fx;
      dirZ = target.fz;
    }
  }

  const backstab = target.fx * dirX + target.fz * dirZ >= COMBAT.backstabDot;
  const mods = attacker ? attacker.mods : undefined;
  const marked = target.markTicks > 0 || (mods !== undefined && mods.poisonMarks > 0 && target.poisonTicks > 0);
  const big = stats.ai === "elite" || stats.ai === "boss";
  const baseDamage = spec.damage;
  const moveId = spec.moveId;

  let mult = 1;
  if (backstab) mult *= 1 + COMBAT.backstabBonus + (mods ? mods.backstabBonusAdd : 0);
  if (marked && spec.markBonus > 0) mult *= 1 + spec.markBonus;
  if (marked && mods && mods.markDamageAdd > 0) mult *= 1 + mods.markDamageAdd;
  let crit = false;
  if (attacker && mods) {
    mult *= tierValue(COMBAT.comboDamageMult, comboTier(attacker.combo));
    mult *= mods.damageMul;
    const extra = conditionalBonus(attacker, mods, target, big);
    if (extra > 0) mult *= 1 + extra;
    const hero = getHeroStats(attacker.heroId);
    const forced = mods.afterimageCrit > 0 && moveId === "afterimage";
    if (forced || world.rng.chance(hero.critChance + mods.critChanceAdd)) {
      crit = true;
      mult *= hero.critMultiplier + mods.critMultAdd;
    }
  }
  const guard = stats.frontGuard;
  const guarded = guard !== undefined
    && target.state !== "stagger"
    && !(target.maxArmor > 0 && target.armor <= 0)
    && -(target.fx * dirX + target.fz * dirZ) >= cosDeg(guard.arcDeg * 0.5);
  if (guarded) mult *= guard.damageMul;
  const damage = Math.max(1, Math.round(spec.damage * mult));

  let armored = guarded;
  let hpLoss = damage;
  let breakArmor = false;
  if (target.armor > 0) {
    armored = true;
    hpLoss = Math.round(damage * COMBAT.armorHpRatio);
    target.armor -= damage;
    if (target.armor <= 0) {
      target.armor = 0;
      breakArmor = true;
      target.armorRegenTicks = secondsToTicks(stats.armorRegenSec);
    }
  }
  target.hp -= hpLoss;
  if (target.hp > 0 && mods && mods.executeBelow > 0 && !big && target.hp < target.maxHp * mods.executeBelow) target.hp = 0;
  const killed = target.hp <= 0;
  if (killed) target.hp = 0;
  world.run.state.stats.damageDealt += damage;

  const stop = secondsToTicks(spec.hitstop);
  if (stop > target.hitstopTicks) target.hitstopTicks = stop;

  if (!armored) {
    const kb = spec.knockback * stats.knockbackScale;
    target.kbX = dirX * kb;
    target.kbZ = dirZ * kb;
    const st = secondsToTicks(spec.stagger * stats.staggerScale);
    if (st > 0) staggerEnemy(world, target, st);
  }

  world.emit({
    type: "hit",
    tick: world.tick,
    sourceId,
    targetId: target.id,
    damage,
    crit,
    x: target.x - dirX * target.radius,
    z: target.z - dirZ * target.radius,
    dirX: armored ? 0 : dirX,
    dirZ: armored ? 0 : dirZ,
    moveId: spec.moveId,
    weight: spec.weight,
    backstab,
    marked,
    armored,
    killed,
  });

  if (breakArmor && !killed) {
    world.emit({ type: "armorBreak", tick: world.tick, id: target.id });
    staggerEnemy(world, target, secondsToTicks(stats.armorBreakStaggerSec));
  }

  if (attacker) {
    creditHit(world, attacker, spec.gauge);
    if (spec.weight > 0) rallyOnHit(world, attacker);
  }

  if (attacker && mods) onHitEffects(world, attacker, mods, target, moveId, baseDamage, crit, killed);

  if (killed) killEnemy(world, target, attacker, sourceId, marked);
  return stop;
}

function conditionalBonus(p: PlayerEntity, mods: PlayerMods, target: EnemyEntity, big: boolean): number {
  let add = 0;
  if (mods.lowHpDamageAdd > 0 && p.hp < p.maxHp * REWARD_TUNING.lowHpPct) add += mods.lowHpDamageAdd;
  if (mods.fullHpDamageAdd > 0 && target.hp >= target.maxHp) add += mods.fullHpDamageAdd;
  if (mods.lowTargetDamageAdd > 0 && target.hp < target.maxHp * REWARD_TUNING.lowTargetPct) add += mods.lowTargetDamageAdd;
  if (mods.bigDamageAdd > 0 && big) add += mods.bigDamageAdd;
  if (mods.slowedDamageAdd > 0 && target.slowTicks > 0) add += mods.slowedDamageAdd;
  if (mods.eclipseDamageAdd > 0 && p.eclipseTicks > 0) add += mods.eclipseDamageAdd;
  return add;
}

function healBy(world: World, p: PlayerEntity, heal: number, source: HealSource): void {
  if (!(heal > 0) || p.action === "dead") return;
  const amount = Math.min(heal, p.maxHp - p.hp);
  if (!(amount > 0)) return;
  p.hp += amount;
  if (p.hp + p.rallyHp > p.maxHp) p.rallyHp = p.maxHp - p.hp;
  world.emit({ type: "heal", tick: world.tick, id: p.id, amount, source });
}

function markEnemy(world: World, e: EnemyEntity, sourceId: EntityId): void {
  e.markTicks = Math.max(1, secondsToTicks(COMBAT.markDurationSec));
  world.emit({ type: "mark", tick: world.tick, targetId: e.id, sourceId });
}

const CHAIN_MOVE = "critChain";
const THORN_MOVE = "thorns";

function onHitEffects(
  world: World,
  p: PlayerEntity,
  mods: PlayerMods,
  target: EnemyEntity,
  moveId: string,
  baseDamage: number,
  crit: boolean,
  killed: boolean,
): void {
  if (crit && mods.critHeal > 0) healBy(world, p, mods.critHeal, "kill");
  const orb = moveId.startsWith("orb_");
  if (!killed && world.isLive(target)) {
    if (!orb && mods.hitSlowChance > 0 && world.rng.chance(mods.hitSlowChance)) {
      applySlow(world, target, REWARD_TUNING.hitSlowAmount, secondsToTicks(REWARD_TUNING.hitSlowSec));
    }
    if (!orb && mods.hitPoisonDps > 0) {
      applyPoison(world, target, mods.hitPoisonDps, secondsToTicks(REWARD_TUNING.hitPoisonSec), p.id);
    }
    const sealed = crit && mods.critMarkChance > 0 && (mods.critMarkChance >= 1 || world.rng.chance(mods.critMarkChance));
    if (sealed || (mods.afterimageCrit > 0 && moveId === "afterimage")) markEnemy(world, target, p.id);
  }
  if (crit && mods.critChain > 0 && moveId !== CHAIN_MOVE) critChain(world, p, target, baseDamage * REWARD_TUNING.critChainMul, mods.critChain);
}

const chainNear: EntityId[] = [];
const chainPick: EnemyEntity[] = [];
const chainSpec: EnemyHitSpec = { moveId: CHAIN_MOVE, damage: 0, knockback: 1, stagger: 0.1, hitstop: 0, weight: 0, gauge: 1, markBonus: 0, dirX: 0, dirZ: 0 };

function critChain(world: World, p: PlayerEntity, from: EnemyEntity, damage: number, count: number): void {
  if (!(damage > 0)) return;
  const fx = from.x;
  const fz = from.z;
  const range = REWARD_TUNING.critChainRange;
  world.queryNear(fx, fz, range, chainNear);
  chainPick.length = 0;
  for (const id of chainNear) {
    if (id === from.id) continue;
    const e = world.getEntity(id);
    if (!e || e.kind !== "enemy" || e.state === "spawn") continue;
    const dx = e.x - fx;
    const dz = e.z - fz;
    if (Math.sqrt(dx * dx + dz * dz) - e.radius > range) continue;
    chainPick.push(e);
  }
  chainPick.sort((a, b) => {
    const da = (a.x - fx) * (a.x - fx) + (a.z - fz) * (a.z - fz);
    const db = (b.x - fx) * (b.x - fx) + (b.z - fz) * (b.z - fz);
    return da - db || a.id - b.id;
  });
  const list = chainPick.slice(0, count);
  chainPick.length = 0;
  for (const e of list) {
    if (!world.isLive(e)) continue;
    world.emit({ type: "chain", tick: world.tick, fromX: fx, fromZ: fz, toX: e.x, toZ: e.z });
    chainSpec.damage = damage;
    hitEnemy(world, p, p.id, fx, fz, e, chainSpec);
  }
}

const thornSpec: EnemyHitSpec = { moveId: THORN_MOVE, damage: 0, knockback: 2, stagger: 0, hitstop: 0.03, weight: 0, gauge: 0, markBonus: 0, dirX: 0, dirZ: 0 };

function reflectThorns(world: World, p: PlayerEntity, sourceId: EntityId): void {
  const dmg = p.mods.thornsDamage * p.mods.thornsMul;
  if (!(dmg > 0) || p.action === "dead") return;
  const src = world.getEntity(sourceId);
  if (!src || src.kind !== "enemy" || !world.isLive(src)) return;
  thornSpec.damage = dmg;
  thornSpec.stagger = p.mods.thornsMul > 1 ? REWARD_TUNING.thornsStaggerSec : 0;
  hitEnemy(world, p, p.id, p.x, p.z, src, thornSpec);
}

function placeKillBlast(world: World, killer: PlayerEntity, x: number, z: number): void {
  const damage = killer.mods.killBlastDamage;
  if (!(damage > 0)) return;
  addHazard(world, {
    kind: "bloodBurst",
    hits: "monsters",
    sourceId: killer.id,
    x,
    z,
    radius: REWARD_TUNING.killBlastRadius,
    delayTicks: REWARD_TUNING.killBlastDelayTicks,
    damage,
    knockback: 3,
    hitstop: 0.03,
    stagger: 0.2,
    weight: 0,
    moveId: "bloodBurst",
  });
}

export function killEnemy(
  world: World,
  target: EnemyEntity,
  killer: PlayerEntity | undefined,
  sourceId: EntityId,
  marked: boolean,
): void {
  releaseToken(world, target);
  world.emit({ type: "death", tick: world.tick, id: target.id, killerId: sourceId });
  world.despawn(target.id, "killed");
  const stats = world.run.state.stats;
  stats.killsBy[target.archetype] = (stats.killsBy[target.archetype] ?? 0) + 1;
  const burst = getEnemyStats(target.archetype).deathBurst;
  if (burst) placeHazard(world, target.id, burst, target.x, target.z, burst.delay, "deathBurst");
  if (!killer || !world.isLive(killer)) return;
  world.run.state.stats.kills++;
  const max = maxDashCharges(killer);
  if (marked && killer.dashCharges < max) {
    killer.dashCharges++;
    if (killer.dashCharges >= max) killer.dashRechargeTicks = 0;
  }
  const km = killer.mods;
  const heal = km.healOnKill * (killer.eclipseTicks > 0 ? km.eclipseKillHealMul : 1);
  if (heal > 0) healBy(world, killer, heal, "kill");
  if (km.killGauge > 0 && killer.eclipseTicks === 0 && killer.action !== "dead") {
    killer.gauge = Math.min(COMBAT.gaugeMax, killer.gauge + km.killGauge * km.gaugeGainMul);
  }
  if (km.killBlastDamage > 0) placeKillBlast(world, killer, target.x, target.z);
}

function staggerEnemy(world: World, e: EnemyEntity, ticks: number): void {
  if (e.state === "stagger") {
    const left = e.stateDuration - e.stateTick;
    if (ticks > left) {
      e.stateDuration = e.stateTick + ticks;
    }
    return;
  }
  releaseToken(world, e);
  setEnemyState(e, "stagger");
  e.attackId = "";
  e.stateDuration = ticks;
}

function creditHit(world: World, p: PlayerEntity, gauge: number): void {
  const before = comboTier(p.combo);
  p.combo++;
  p.comboTicks = secondsToTicks(COMBAT.comboDropSec * p.mods.comboTimeMul);
  const stats = world.run.state.stats;
  if (p.combo > stats.maxCombo) stats.maxCombo = p.combo;
  const tier = comboTier(p.combo);
  world.emit({
    type: "combo",
    tick: world.tick,
    id: p.id,
    count: p.combo,
    tier,
    tierUp: tier > before,
    dropped: false,
  });
  if (p.eclipseTicks === 0 && gauge > 0) {
    const gain = gauge * tierValue(COMBAT.comboGaugeMult, tier) * p.mods.gaugeGainMul * world.run.state.gaugeGainMul;
    p.gauge = Math.min(COMBAT.gaugeMax, p.gauge + gain);
  }
}

export function hitPlayer(
  world: World,
  sourceId: EntityId,
  ox: number,
  oz: number,
  target: PlayerEntity,
  damage: number,
  knockback: number,
  hitstopSec: number,
  weight: 0 | 1 | 2,
  moveId: string,
): boolean {
  if (!world.isLive(target) || isPlayerInvulnerable(target) || world.cheats.godMode) return false;
  let dirX = target.x - ox;
  let dirZ = target.z - oz;
  const l = Math.sqrt(dirX * dirX + dirZ * dirZ);
  if (l > 1e-6) {
    dirX /= l;
    dirZ /= l;
  } else {
    dirX = -target.fx;
    dirZ = -target.fz;
  }
  const scaled = damage * world.run.state.enemyDamageMul * target.mods.damageTakenMul;
  const dmg = damage > 0 ? Math.max(1, Math.round(scaled)) : 0;
  const hpBefore = target.hp;
  target.hp -= dmg;
  const killed = target.hp <= 0;
  if (killed) target.hp = 0;
  world.run.state.stats.damageTaken += hpBefore - target.hp;
  onPlayerHurt(target, hpBefore - target.hp);
  const stop = secondsToTicks(hitstopSec);
  if (stop > target.hitstopTicks) target.hitstopTicks = stop;

  world.emit({
    type: "hit",
    tick: world.tick,
    sourceId,
    targetId: target.id,
    damage: dmg,
    crit: false,
    x: target.x - dirX * target.radius,
    z: target.z - dirZ * target.radius,
    dirX,
    dirZ,
    moveId,
    weight,
    backstab: false,
    marked: false,
    armored: false,
    killed,
  });

  if (killed) {
    setAction(target, "dead", "", 1);
    target.vx = 0;
    target.vz = 0;
    target.kbX = 0;
    target.kbZ = 0;
    if (target.eclipseTicks > 0) {
      target.eclipseTicks = 0;
      world.emit({ type: "eclipse", tick: world.tick, id: target.id, active: false });
    }
    world.emit({ type: "death", tick: world.tick, id: target.id, killerId: sourceId });
    return true;
  }

  if (dmg > 0 && target.mods.thornsDamage > 0) reflectThorns(world, target, sourceId);
  target.invulnTicks = secondsToTicks(COMBAT.hurtInvulnSec);
  if (!hasSuperArmor(target)) {
    const kb = knockback * COMBAT.playerKnockbackScale;
    target.kbX = dirX * kb;
    target.kbZ = dirZ * kb;
    setAction(target, "hurt", "", 1);
    target.vx = 0;
    target.vz = 0;
    target.pursuitLeft = 0;
  }
  return true;
}
