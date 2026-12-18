import { MOVES, PROJECTILES } from "../../data/moves";
import { shapeReach } from "../combat/shapes";
import { SIM_DT, secondsToTicks } from "../core/constants";
import type { EnemyEntity, PlayerEntity } from "../core/entity";

export const WAVE_SPAWN_OFFSET = 0.6;

export interface WaveLane {
  first: number;
  last: number;
  radius: number;
}

export function waveLane(projType: string): WaveLane | null {
  const def = PROJECTILES[projType];
  if (!def) return null;
  const step = def.speed * SIM_DT;
  const ticks = Math.max(1, secondsToTicks(def.life));
  return { first: WAVE_SPAWN_OFFSET + step, last: WAVE_SPAWN_OFFSET + step * ticks, radius: def.radius };
}

export function waveReach(projType: string): number {
  const lane = waveLane(projType);
  return lane ? lane.last + lane.radius : 0;
}

export function inWaveLane(
  lane: WaveLane,
  px: number,
  pz: number,
  dirX: number,
  dirZ: number,
  ex: number,
  ez: number,
  er: number,
): boolean {
  const dx = ex - px;
  const dz = ez - pz;
  const along = Math.min(lane.last, Math.max(lane.first, dx * dirX + dz * dirZ));
  const cx = dx - dirX * along;
  const cz = dz - dirZ * along;
  const r = lane.radius + er;
  return cx * cx + cz * cz <= r * r;
}

export function radiusMulFor(p: PlayerEntity, moveId: string): number {
  return moveId === "whirl" ? p.mods.whirlRadiusMul : 1;
}

export function basicAttackReach(p: PlayerEntity): number {
  const shape = MOVES.atk1.hits[0]?.shape;
  if (!shape) return 0;
  return shapeReach(shape) * radiusMulFor(p, "atk1");
}

export function enemyInBasicReach(p: PlayerEntity, e: EnemyEntity, reach: number): boolean {
  if (e.state === "spawn") return false;
  const dx = e.x - p.x;
  const dz = e.z - p.z;
  const r = reach + e.radius;
  return dx * dx + dz * dz <= r * r;
}
