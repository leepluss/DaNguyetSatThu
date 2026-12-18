import { RECOVERY } from "../../data/recovery";
import { SIM_HZ, secondsToTicks } from "../core/constants";
import type { PlayerEntity } from "../core/entity";
import type { World } from "../core/world";
import { healPlayer } from "./rewardOffer";

function isCalm(world: World): boolean {
  const phase = world.run.state.phase;
  return phase === "reward" || phase === "door";
}

function nextRoomIsBoss(world: World): boolean {
  const run = world.run;
  return run.stageConfig?.rooms[run.state.roomIndex + 1]?.kind === "boss";
}

export function updateRecovery(world: World, p: PlayerEntity): void {
  if (p.action === "dead") {
    p.rallyHp = 0;
    p.rallyHoldTicks = 0;
    p.regenAcc = 0;
    return;
  }
  const phase = world.run.state.phase;
  if (phase === "victory" || phase === "defeat") return;

  if (p.rallyHp > 0) {
    if (p.rallyHoldTicks > 0) p.rallyHoldTicks--;
    else p.rallyHp = Math.max(0, p.rallyHp - (p.maxHp * RECOVERY.rallyDecayPctPerSec) / SIM_HZ);
    if (p.hp + p.rallyHp > p.maxHp) p.rallyHp = Math.max(0, p.maxHp - p.hp);
  }
  if (p.regenDelayTicks > 0) p.regenDelayTicks--;

  if (p.hp >= p.maxHp) {
    p.regenAcc = 0;
    return;
  }
  const calm = isCalm(world);
  let perSec = 0;
  if (calm) {
    if (p.calmLeft > 0) perSec = nextRoomIsBoss(world) ? RECOVERY.calmBeforeBossPctPerSec : RECOVERY.calmPctPerSec;
  } else if (p.regenDelayTicks <= 0) {
    perSec = RECOVERY.regenPctPerSec;
  }
  if (perSec <= 0) return;

  let gain = (p.maxHp * perSec) / SIM_HZ;
  if (calm) {
    gain = Math.min(gain, p.calmLeft);
    p.calmLeft -= gain;
  }
  p.regenAcc += gain;
  if (p.regenAcc >= 1) {
    const whole = Math.floor(p.regenAcc);
    p.regenAcc -= whole;
    healPlayer(world, p, whole, "regen");
  }
}

export function beginCalm(world: World, p: PlayerEntity): void {
  const cap = nextRoomIsBoss(world) ? RECOVERY.calmCapBeforeBossPct : RECOVERY.calmCapPct;
  p.calmLeft = p.maxHp * cap;
}

export function onPlayerHurt(p: PlayerEntity, lost: number): void {
  if (lost <= 0) return;
  p.regenDelayTicks = secondsToTicks(RECOVERY.regenDelaySec);
  p.regenAcc = 0;
  if (p.hp <= 0) {
    p.rallyHp = 0;
    p.rallyHoldTicks = 0;
    return;
  }
  p.rallyHp = Math.min(p.maxHp - p.hp, p.rallyHp + lost * RECOVERY.rallyRatio);
  p.rallyHoldTicks = secondsToTicks(RECOVERY.rallyHoldSec);
}

export function rallyOnHit(world: World, p: PlayerEntity): void {
  if (p.rallyHp <= 0 || p.action === "dead") return;
  const per = Math.max(1, Math.round(p.maxHp * RECOVERY.rallyPerHitPct));
  const amount = Math.min(per, Math.ceil(p.rallyHp));
  p.rallyHp = Math.max(0, p.rallyHp - amount);
  healPlayer(world, p, amount, "rally");
}
