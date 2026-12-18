import type { EnemyState } from "../../sim/core/entity";

export type EnemyClipKey = "idle" | "move" | "windup" | "strike" | "recover" | "stagger" | "death" | "spawn";

export type AttackClipPhase = "windup" | "strike" | "recover";

export function attackClipKey(attackId: string, phase: AttackClipPhase): string {
  return `atk:${attackId}:${phase}`;
}

export const STATE_FALLBACK: Record<EnemyState | "death", EnemyClipKey[]> = {
  spawn: ["spawn", "idle"],
  idle: ["idle"],
  chase: ["move", "idle"],
  windup: ["windup", "strike", "idle"],
  strike: ["strike", "windup", "idle"],
  recover: ["recover", "strike", "windup", "idle"],
  stagger: ["stagger", "idle"],
  death: ["death"],
};

const ATTACK_ORDER: Record<AttackClipPhase, AttackClipPhase[]> = {
  windup: ["windup", "strike"],
  strike: ["strike", "windup"],
  recover: ["recover", "strike", "windup"],
};

export const ATTACK_PHASES: readonly AttackClipPhase[] = ["windup", "strike", "recover"];

export function isAttackPhase(s: string): s is AttackClipPhase {
  return s === "windup" || s === "strike" || s === "recover";
}

export function clipChain(state: EnemyState | "death", attackId: string): string[] {
  const base = STATE_FALLBACK[state];
  if (!attackId || !isAttackPhase(state)) return base;
  return [...ATTACK_ORDER[state].map((p) => attackClipKey(attackId, p)), ...base];
}

export function pickClipKey(has: (key: string) => boolean, state: EnemyState | "death", attackId: string): string | undefined {
  return clipChain(state, attackId).find(has);
}

export interface AttackPlayback {
  speed: number;
  startSec: number;
}

export function attackPlayback(
  phase: number,
  covers: readonly number[],
  clipSec: number,
  strikeAt: number,
  durations: readonly [number, number, number],
): AttackPlayback {
  const first = Math.min(...covers);
  const last = Math.max(...covers);
  const S = Math.min(clipSec * 0.95, Math.max(0, strikeAt));
  const sum = (a: number, b: number): number => {
    let t = 0;
    for (let i = a; i <= b; i++) t += durations[i]!;
    return Math.max(1e-3, t);
  };
  if (first === 0 && last > 0) {
    if (phase === 0) return { speed: clamp(S / durations[0], 0.25, 3), startSec: 0 };
    return { speed: clamp((clipSec - S) / sum(1, last), 0.4, 3), startSec: S };
  }
  const lo = phase === 0 ? 0.25 : 0.4;
  return { speed: clamp(clipSec / sum(first, last), lo, 3), startSec: 0 };
}

export function strikeSeconds(value: number, unit: string | undefined, clipSec: number | undefined): number {
  if (unit !== "fraction" || clipSec === undefined || !(clipSec > 0)) return value;
  return Math.min(1, Math.max(0, value)) * clipSec;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
