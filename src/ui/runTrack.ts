import type { RoomKind, StarCondition } from "../data/stages";
import type { RunPhase } from "../sim/run/runState";
import { SIM_HZ } from "../sim/core/constants";

export interface RoomNode {
  n: number;
  kind: RoomKind;
  done: boolean;
  now: boolean;
}

export function roomNodes(kinds: readonly RoomKind[], index: number, phase: RunPhase): RoomNode[] {
  const cleared = phase === "reward" || phase === "door" || phase === "victory";
  return kinds.map((kind, i) => ({
    n: i + 1,
    kind,
    done: i < index || (i === index && cleared),
    now: i === index,
  }));
}

export function timeGoalSec(stars: readonly StarCondition[] | undefined): number {
  for (const c of stars ?? []) if (c.kind === "time" && c.seconds > 0) return c.seconds;
  return 0;
}

export function pastGoal(ticks: number, goalSec: number): boolean {
  return goalSec > 0 && ticks > goalSec * SIM_HZ;
}

export function railProgress(total: number, index: number): number {
  if (total <= 1) return 0;
  return Math.min(1, Math.max(0, index / (total - 1)));
}
