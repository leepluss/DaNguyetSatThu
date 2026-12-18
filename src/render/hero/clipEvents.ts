export type BladeSide = "l" | "r";

export interface HitWindow {
  start: number;
  end: number;
  blades: BladeSide[];
}

export interface ClipEvents {
  duration: number;
  loop: boolean;
  windupEnd: number;
  strikeEnd: number;
  hits: HitWindow[];
  cancelFrom: number;
  release?: number;
}

export const HERO_CLIP_EVENTS: Record<string, ClipEvents> = {
  idle_combat: { duration: 2.0, loop: true, windupEnd: 0, strikeEnd: 0, hits: [], cancelFrom: 0 },
  idle_rest: { duration: 3.2, loop: true, windupEnd: 0, strikeEnd: 0, hits: [], cancelFrom: 0 },
  run: { duration: 0.633, loop: true, windupEnd: 0, strikeEnd: 0, hits: [], cancelFrom: 0 },
  attack_1: { duration: 0.4, loop: false, windupEnd: 0.11, strikeEnd: 0.22, hits: [{ start: 0.12, end: 0.22, blades: ["l", "r"] }], cancelFrom: 0.26 },
  attack_2: { duration: 0.4, loop: false, windupEnd: 0.13, strikeEnd: 0.25, hits: [{ start: 0.14, end: 0.25, blades: ["l", "r"] }], cancelFrom: 0.29 },
  attack_3: { duration: 0.55, loop: false, windupEnd: 0.12, strikeEnd: 0.42, hits: [{ start: 0.14, end: 0.42, blades: ["l", "r"] }], cancelFrom: 0.45 },
  attack_4: { duration: 0.65, loop: false, windupEnd: 0.27, strikeEnd: 0.38, hits: [{ start: 0.29, end: 0.38, blades: ["l", "r"] }], cancelFrom: 0.48 },
  dash: { duration: 0.28, loop: false, windupEnd: 0, strikeEnd: 0.2, hits: [], cancelFrom: 0.2 },
  skill_whirl: { duration: 0.375, loop: true, windupEnd: 0, strikeEnd: 0.375, hits: [{ start: 0, end: 0.375, blades: ["l", "r"] }], cancelFrom: 0 },
  skill_crescent: { duration: 0.5, loop: false, windupEnd: 0.16, strikeEnd: 0.24, hits: [{ start: 0.16, end: 0.24, blades: ["l", "r"] }], cancelFrom: 0.34, release: 0.18 },
};
