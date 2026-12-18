import { COMBAT, MOVES } from "../../data/moves";
import type { MoveDef } from "../../data/moves";
import { secondsToTicks } from "../core/constants";
import type { PlayerAction, PlayerEntity } from "../core/entity";

export function currentMove(p: PlayerEntity): MoveDef | undefined {
  if (p.moveId === "") return undefined;
  return (MOVES as Record<string, MoveDef>)[p.moveId];
}

export function moveTicks(p: PlayerEntity, seconds: number): number {
  return secondsToTicks(seconds / (p.actionSpeed > 0 ? p.actionSpeed : 1));
}

export function actionDurationTicks(p: PlayerEntity): number {
  if (p.action === "dead") return Number.MAX_SAFE_INTEGER;
  if (p.action === "hurt") return secondsToTicks(COMBAT.hurtSec);
  const m = currentMove(p);
  return m ? moveTicks(p, m.duration) : 0;
}

export function setAction(p: PlayerEntity, action: PlayerAction, moveId: string, speed: number): void {
  p.action = action;
  p.moveId = moveId;
  p.actionTick = 0;
  p.actionSeq++;
  p.actionSpeed = speed;
  p.hitWindow = -1;
  p.hitWindowStopped = false;
  p.hitIds.length = 0;
  p.projFired = false;
  p.aimTargetId = -1;
  p.lungeDist = 0;
}

export function clearAction(p: PlayerEntity): void {
  p.action = "none";
  p.moveId = "";
  p.actionTick = 0;
  p.actionSpeed = 1;
  p.hitWindow = -1;
  p.hitIds.length = 0;
  p.aimTargetId = -1;
  p.lungeDist = 0;
}

export function isPlayerInvulnerable(p: PlayerEntity): boolean {
  if (p.action === "dead" || p.invulnTicks > 0) return true;
  const m = currentMove(p);
  if (!m || !m.invuln) return false;
  return p.actionTick >= moveTicks(p, m.invuln.from) && p.actionTick < moveTicks(p, m.invuln.to);
}

export function hasSuperArmor(p: PlayerEntity): boolean {
  if (p.action === "skill") return true;
  return p.moveId === "eclipse" || p.moveId === "eclipseFinisher";
}

export function maxDashCharges(p: PlayerEntity): number {
  return Math.max(0, Math.round(COMBAT.dashCharges + p.mods.dashChargesAdd));
}

export function dashRechargeTicks(p: PlayerEntity): number {
  return secondsToTicks(COMBAT.dashRechargeSec * p.mods.dashRechargeMul);
}

export function comboTier(count: number): number {
  const tiers = COMBAT.comboTiers;
  let t = 0;
  for (let i = 0; i < tiers.length; i++) {
    if (count >= (tiers[i] ?? Infinity)) t = i + 1;
  }
  return t;
}

export function tierValue(table: readonly number[], tier: number): number {
  if (table.length === 0) return 1;
  return table[Math.min(tier, table.length - 1)] ?? 1;
}
