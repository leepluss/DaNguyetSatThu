import type { HitShape, SkillSlot } from "../sim/core/events";

export interface MoveHit {
  start: number;
  end: number;
  shape: HitShape;
  damage: number;
  knockback: number;
  stagger: number;
  hitstop: number;
  weight: 0 | 1 | 2;
  gauge: number;
}

export interface MoveDef {
  slot: SkillSlot;
  clip: string;
  clipSpeed: number;
  clipLoop?: boolean;
  duration: number;
  cancelFrom: number;
  attackCancelFrom?: number;
  noMoveCancel?: boolean;
  hits: MoveHit[];
  lunge?: { distance: number; from: number; to: number };
  moveScale: number;
  cooldown?: number;
  invuln?: { from: number; to: number };
  projectile?: { type: string; at: number };
  next?: string;
  params?: Record<string, number>;
}

export interface ProjectileDef {
  speed: number;
  radius: number;
  visualRadius?: number;
  life: number;
  damage: number;
  pierce: boolean;
  knockback: number;
  stagger: number;
  hitstop: number;
  weight: 0 | 1 | 2;
  gauge: number;
}

export type MoveId =
  | "atk1"
  | "atk2"
  | "atk3"
  | "atk4"
  | "dash"
  | "crescent"
  | "pursuit"
  | "whirl"
  | "eclipse"
  | "eclipseFinisher";

const ATK_ARC = (radius: number, angleDeg: number): HitShape => ({ kind: "arc", radius, angleDeg });

function whirlHits(): MoveHit[] {
  const out: MoveHit[] = [];
  for (let i = 0; i < 8; i++) {
    out.push({
      start: 0.02 + i * 0.1875,
      end: 0.1 + i * 0.1875,
      shape: { kind: "circle", radius: 2.6, forward: 0 },
      damage: 6,
      knockback: 0.5,
      stagger: 0.15,
      hitstop: 0.03,
      weight: 0,
      gauge: 1,
    });
  }
  return out;
}

export const MOVES: Record<MoveId, MoveDef> = {
  atk1: {
    slot: "attack",
    clip: "attack_1",
    clipSpeed: 1,
    duration: 0.4,
    cancelFrom: 0.26,
    hits: [
      { start: 0.12, end: 0.22, shape: ATK_ARC(2.2, 130), damage: 12, knockback: 3, stagger: 0.25, hitstop: 0.05, weight: 0, gauge: 2 },
    ],
    lunge: { distance: 0.6, from: 0.04, to: 0.14 },
    moveScale: 0.4,
    next: "atk2",
  },
  atk2: {
    slot: "attack",
    clip: "attack_2",
    clipSpeed: 1,
    duration: 0.4,
    cancelFrom: 0.29,
    hits: [
      { start: 0.14, end: 0.25, shape: ATK_ARC(2.2, 140), damage: 14, knockback: 3, stagger: 0.25, hitstop: 0.05, weight: 0, gauge: 2 },
    ],
    lunge: { distance: 0.6, from: 0.06, to: 0.16 },
    moveScale: 0.4,
    next: "atk3",
  },
  atk3: {
    slot: "attack",
    clip: "attack_3",
    clipSpeed: 1,
    duration: 0.55,
    cancelFrom: 0.45,
    hits: [
      { start: 0.14, end: 0.27, shape: ATK_ARC(2.4, 220), damage: 9, knockback: 2, stagger: 0.2, hitstop: 0.04, weight: 0, gauge: 2 },
      { start: 0.28, end: 0.42, shape: ATK_ARC(2.4, 220), damage: 10, knockback: 4, stagger: 0.3, hitstop: 0.05, weight: 1, gauge: 2 },
    ],
    lunge: { distance: 0.5, from: 0.08, to: 0.2 },
    moveScale: 0.3,
    next: "atk4",
  },
  atk4: {
    slot: "attack",
    clip: "attack_4",
    clipSpeed: 1,
    duration: 0.65,
    cancelFrom: 0.48,
    hits: [
      { start: 0.29, end: 0.38, shape: ATK_ARC(2.8, 220), damage: 22, knockback: 7, stagger: 0.5, hitstop: 0.09, weight: 2, gauge: 4 },
    ],
    lunge: { distance: 1.0, from: 0.2, to: 0.3 },
    moveScale: 0.15,
    next: "atk1",
  },
  dash: {
    slot: "dash",
    clip: "dash",
    clipSpeed: 1,
    duration: 0.28,
    cancelFrom: 0.2,
    hits: [],
    lunge: { distance: 5, from: 0, to: 0.2 },
    moveScale: 0,
    invuln: { from: 0, to: 0.26 },
  },
  crescent: {
    slot: "skill1",
    clip: "skill_crescent",
    clipSpeed: 1,
    duration: 0.5,
    cancelFrom: 0.34,
    hits: [],
    moveScale: 0.2,
    cooldown: 5,
    projectile: { type: "crescent", at: 0.18 },
    params: { aimRange: 10, assistConeDeg: 70, lockTurnDeg: 40 },
  },
  pursuit: {
    slot: "skill2",
    clip: "attack_2",
    clipSpeed: 1.25,
    duration: 0.32,
    cancelFrom: 0.32,
    hits: [
      { start: 0.112, end: 0.2, shape: ATK_ARC(2.4, 120), damage: 26, knockback: 4, stagger: 0.4, hitstop: 0.07, weight: 1, gauge: 3 },
    ],
    moveScale: 0,
    noMoveCancel: true,
    cooldown: 8,
    invuln: { from: 0, to: 0.32 },
    params: { range: 10, maxTargets: 3, markBonus: 0.6, behindGap: 0.15 },
  },
  whirl: {
    slot: "skill3",
    clip: "skill_whirl",
    clipSpeed: 1,
    clipLoop: true,
    duration: 1.5,
    cancelFrom: 0.375,
    attackCancelFrom: 1.5,
    noMoveCancel: true,
    hits: whirlHits(),
    moveScale: 0.55,
    cooldown: 12,
    params: { pullRadius: 5, pullSpeed: 3.5 },
  },
  eclipse: {
    slot: "ultimate",
    clip: "attack_4",
    clipSpeed: 1.3,
    duration: 0.5,
    cancelFrom: 0.5,
    hits: [],
    moveScale: 0,
    noMoveCancel: true,
    invuln: { from: 0, to: 0.5 },
  },
  eclipseFinisher: {
    slot: "ultimate",
    clip: "attack_3",
    clipSpeed: 0.8,
    duration: 0.6875,
    cancelFrom: 0.6875,
    hits: [
      { start: 0.175, end: 0.525, shape: { kind: "circle", radius: 7, forward: 0 }, damage: 70, knockback: 10, stagger: 1.2, hitstop: 0.12, weight: 2, gauge: 0 },
    ],
    moveScale: 0,
    noMoveCancel: true,
    invuln: { from: 0, to: 0.6875 },
  },
};

const CRESCENT: ProjectileDef = { speed: 16, radius: 1.2, visualRadius: 0.9, life: 0.7, damage: 30, pierce: true, knockback: 4, stagger: 0.3, hitstop: 0.05, weight: 1, gauge: 3 };

export const PROJECTILES: Record<string, ProjectileDef> = {
  crescent: CRESCENT,
  crescentSide: CRESCENT,
  eclipseWave: { speed: 18, radius: 0.7, life: 0.23, damage: 12, pierce: true, knockback: 2, stagger: 0.15, hitstop: 0.03, weight: 0, gauge: 0 },
  bolt: { speed: 7, radius: 0.3, life: 2.5, damage: 10, pierce: false, knockback: 4, stagger: 0, hitstop: 0.05, weight: 1, gauge: 0 },
  finisherWave: { speed: 17, radius: 0.85, life: 0.55, damage: 20, pierce: true, knockback: 3, stagger: 0.25, hitstop: 0.04, weight: 1, gauge: 1 },
  thorn: { speed: 8, radius: 0.35, life: 2.6, damage: 12, pierce: false, knockback: 3, stagger: 0, hitstop: 0.05, weight: 1, gauge: 0 },
  shard: { speed: 9, radius: 0.28, life: 1.6, damage: 9, pierce: false, knockback: 3, stagger: 0, hitstop: 0.04, weight: 1, gauge: 0 },
  harpoon: { speed: 13, radius: 0.3, life: 1.3, damage: 16, pierce: false, knockback: 6, stagger: 0, hitstop: 0.06, weight: 1, gauge: 0 },
  knife: { speed: 12, radius: 0.3, life: 1.4, damage: 12, pierce: false, knockback: 3, stagger: 0, hitstop: 0.04, weight: 1, gauge: 0 },
  tideOrb: { speed: 6.5, radius: 0.4, life: 3, damage: 14, pierce: false, knockback: 4, stagger: 0, hitstop: 0.05, weight: 1, gauge: 0 },
};

export const COMBAT = {
  gaugeMax: 100,
  inputBufferSec: 0.25,
  comboDropSec: 2.5,
  comboTiers: [10, 25, 50],
  comboDamageMult: [1, 1.1, 1.2, 1.35],
  comboGaugeMult: [1, 1.25, 1.5, 2],
  backstabBonus: 0.3,
  backstabDot: 0.5,
  markDurationSec: 6,
  dashCharges: 2,
  dashRechargeSec: 2.5,
  eclipseDurationSec: 8,
  eclipseAttackSpeed: 1.35,
  autoAimAngleDeg: 120,
  autoAimRange: 4.5,
  autoAimAnyRange: 7,
  chainResetSec: 0.6,
  hurtSec: 0.35,
  hurtInvulnSec: 0.8,
  hurtDashCancelSec: 0.1,
  playerKnockbackScale: 0.6,
  armorHpRatio: 0.25,
  knockbackFriction: 40,
  enemySpawnSec: 0.6,
  bossSpawnSec: 2.6,
  attackTokens: 3,
  tokenHoldSec: 3,
};
