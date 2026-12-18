import { getEnemyStats } from "../../data/enemies";
import type { BossSpecial, BossTuning, EnemyStats } from "../../data/enemies";
import { secondsToTicks } from "../core/constants";
import type { EnemyEntity } from "../core/entity";
import { cosDeg, randomUnit, sinDeg } from "../core/vec";
import type { World } from "../core/world";
import { fireVolley, placeHazard, rotate } from "./attackEffects";
import { beginEnemyAttack, releaseToken, setEnemyState } from "./enemyState";

const AUTO = "auto";

const STEP_MOD = 4096;

function scriptStep(e: EnemyEntity): number {
  return e.aiCounter % STEP_MOD;
}

function summonReadyTick(e: EnemyEntity): number {
  return Math.floor(e.aiCounter / STEP_MOD);
}

function setCounter(e: EnemyEntity, step: number, readyTick: number): void {
  e.aiCounter = Math.max(0, readyTick) * STEP_MOD + (step % STEP_MOD);
}

export function setBossScriptStep(e: EnemyEntity, step: number): void {
  setCounter(e, Math.max(0, Math.floor(step)), summonReadyTick(e));
}

export function isBossArchetype(archetype: string): boolean {
  return getEnemyStats(archetype).ai === "boss";
}

const dir = { x: 0, z: 0 };
const pos = { x: 0, z: 0 };

export function bossSpeedMul(stats: EnemyStats, e: EnemyEntity): number {
  return stats.boss && e.bossPhase >= 2 ? stats.boss.phase2.speedMul : 1;
}

export function bossCooldownMul(stats: EnemyStats, e: EnemyEntity): number {
  return stats.boss && e.bossPhase >= 2 ? stats.boss.phase2.cooldownMul : 1;
}

export function bossSpawnPoint(world: World, archetype: string, out: { x: number; z: number }): void {
  const tune = getEnemyStats(archetype).boss;
  out.x = 0;
  out.z = world.arenaHalfSize * (tune ? tune.spawnZRatio : 0.5);
}

export function updateBossPhase(world: World, e: EnemyEntity, stats: EnemyStats): boolean {
  const tune = stats.boss;
  if (!tune) return false;
  if (e.bossPhase === 0) e.bossPhase = 1;
  if (e.bossPhase >= 2 || e.state === "spawn") return false;
  if (e.hp > e.maxHp * tune.phase2HpRatio) return false;

  e.bossPhase = 2;
  world.emit({ type: "bossPhase", tick: world.tick, id: e.id, phase: 2 });
  releaseToken(world, e);
  setEnemyState(e, "chase");
  e.attackId = "";
  e.attackCd = 0;
  e.chainLeft = 0;
  e.armor = e.maxArmor;
  e.armorRegenTicks = 0;
  e.kbX = 0;
  e.kbZ = 0;
  e.vx = 0;
  e.vz = 0;
  setCounter(e, 0, summonReadyTick(e));
  beginEnemyAttack(world, e, tune.roarAttack);
  placeHazard(world, e.id, tune.roarBlast, e.x, e.z, tune.roarBlast.delay, tune.roarAttack);
  return true;
}

export function bossChase(
  world: World,
  e: EnemyEntity,
  stats: EnemyStats,
  tx: number,
  tz: number,
  d: number,
): void {
  const tune = stats.boss;
  if (!tune) return;
  if (e.attackCd === 0) {
    const id = nextAttack(world, e, stats, tune, d);
    if (id !== "") {
      beginEnemyAttack(world, e, id);
      return;
    }
  }
  if (d > tune.approachStop) {
    e.vx = tx * e.moveSpeed;
    e.vz = tz * e.moveSpeed;
  }
}

function nextAttack(world: World, e: EnemyEntity, stats: EnemyStats, tune: BossTuning, d: number): string {
  const script = e.bossPhase >= 2 ? tune.script2 : tune.script1;
  const step = scriptStep(e);
  let id = script.length > 0 ? (script[step % script.length] ?? AUTO) : AUTO;
  setCounter(e, step + 1, summonReadyTick(e));
  if (id !== AUTO) {
    const atk = stats.attacks[id];
    const sp = atk?.special;
    if (!atk || d > atk.range || (sp?.type === "summon" && !canSummon(world, e, sp.cap))) id = AUTO;
  }
  return id === AUTO ? autoPick(stats, tune, d) : id;
}

function autoPick(stats: EnemyStats, tune: BossTuning, d: number): string {
  let last = "";
  for (const id of tune.autoPick) {
    const atk = stats.attacks[id];
    if (!atk) continue;
    last = id;
    if (d <= atk.range) return id;
  }
  return last;
}

function canSummon(world: World, e: EnemyEntity, cap: number): boolean {
  return world.tick >= summonReadyTick(e) && countMinions(world) < cap;
}

export function countMinions(world: World): number {
  let n = 0;
  for (const o of world.entities()) {
    if (o.kind === "enemy" && getEnemyStats(o.archetype).ai !== "boss") n++;
  }
  return n;
}

export function bossSpecialStart(world: World, e: EnemyEntity, sp: BossSpecial): void {
  switch (sp.type) {
    case "hazardRain":
      hazardRain(world, e, sp);
      return;
    case "summon":
      summon(world, e, sp);
      return;
    case "ring":
    case "fan":
      fireVolley(world, e, sp.projectile, e.bossPhase >= 2 ? sp.count2 : sp.count1, sp.type === "ring" ? 360 : sp.spreadDeg, false);
      return;
  }
}

export function bossSpecialEnd(world: World, e: EnemyEntity, sp: BossSpecial): void {
  if (sp.type !== "ring" && sp.type !== "fan") return;
  const volleys = e.bossPhase >= 2 ? sp.volleys2 : sp.volleys1;
  if (volleys < 2) return;
  fireVolley(world, e, sp.projectile, e.bossPhase >= 2 ? sp.count2 : sp.count1, sp.type === "ring" ? 360 : sp.spreadDeg, true);
}

function hazardRain(world: World, e: EnemyEntity, cfg: Extract<BossSpecial, { type: "hazardRain" }>): void {
  const target = e.targetId ? world.getEntity(e.targetId) : undefined;
  const cx = target ? target.x : e.x + e.fx * cfg.offsetMax;
  const cz = target ? target.z : e.z + e.fz * cfg.offsetMax;
  const delays = e.bossPhase >= 2 ? cfg.delays2 : cfg.delays1;
  const next = (): number => world.rng.next();
  for (let i = 0; i < delays.length; i++) {
    let x = cx;
    let z = cz;
    if (i > 0) {
      randomUnit(next, dir);
      const r = world.rng.range(cfg.offsetMin, cfg.offsetMax);
      x += dir.x * r;
      z += dir.z * r;
    }
    world.clampToArena(x, z, 0.5, pos);
    placeHazard(world, e.id, cfg, pos.x, pos.z, delays[i] ?? 1, e.attackId);
  }
}

function summon(world: World, e: EnemyEntity, cfg: Extract<BossSpecial, { type: "summon" }>): void {
  setCounter(e, scriptStep(e), world.tick + secondsToTicks(cfg.cooldown));
  const room = cfg.cap - countMinions(world);
  if (room <= 0) return;
  const main = Math.min(room, Math.max(0, Math.floor(cfg.count)));
  const extra = e.bossPhase >= 2 ? Math.min(room - main, Math.max(0, Math.floor(cfg.extraCount2))) : 0;
  const total = main + extra;
  if (total <= 0) return;
  randomUnit(() => world.rng.next(), dir);
  const c = cosDeg(360 / total);
  const s = sinDeg(360 / total);
  const wave = world.director.waveIndex;
  for (let i = 0; i < total; i++) {
    const r = world.rng.range(cfg.distMin, cfg.distMax);
    world.clampToArena(e.x + dir.x * r, e.z + dir.z * r, 1, pos);
    world.spawnEnemy(i < main ? cfg.archetype : cfg.extraArchetype2, pos.x, pos.z, wave);
    rotate(dir, c, s);
  }
}
