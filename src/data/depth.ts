import { CHAPTERS } from "./chapters";

export const DEPTH_MAX = 20;

export const DEPTH_TUNING = {
  hpPerLevel: 0.14,
  hpCurve: 0.004,
  damagePerLevel: 0.07,
  speedPerLevel: 0.012,
  speedCap: 1.2,
  healPerLevel: 0.03,
  healFloor: 0.4,
  lootPerLevel: 0.15,
  dropTierEvery: 4,
  extraItemEvery: 5,
  firstClearCrystalBase: 15,
  firstClearCrystalPerLevel: 5,
  firstClearShardPerLevel: 4,
};

export interface DepthScale {
  hp: number;
  damage: number;
  speed: number;
  heal: number;
}

function clampDepth(depth: number): number {
  return Number.isFinite(depth) ? Math.max(0, Math.min(DEPTH_MAX, Math.floor(depth))) : 0;
}

export function normDepth(depth: unknown): number {
  return typeof depth === "number" ? clampDepth(depth) : 0;
}

export function depthScale(depth: number): DepthScale {
  const d = clampDepth(depth);
  const T = DEPTH_TUNING;
  return {
    hp: 1 + d * T.hpPerLevel + d * d * T.hpCurve,
    damage: 1 + d * T.damagePerLevel,
    speed: Math.min(T.speedCap, 1 + d * T.speedPerLevel),
    heal: Math.max(T.healFloor, 1 - d * T.healPerLevel),
  };
}

export function depthLootMul(depth: number): number {
  return 1 + clampDepth(depth) * DEPTH_TUNING.lootPerLevel;
}

export function depthDropTierAdd(depth: number): number {
  return Math.floor(clampDepth(depth) / DEPTH_TUNING.dropTierEvery);
}

export function depthExtraItems(depth: number): number {
  return Math.floor(clampDepth(depth) / DEPTH_TUNING.extraItemEvery);
}

export function depthFirstClearCrystal(depth: number): number {
  const d = clampDepth(depth);
  return d > 0 ? DEPTH_TUNING.firstClearCrystalBase + d * DEPTH_TUNING.firstClearCrystalPerLevel : 0;
}

export function depthFirstClearShard(depth: number): number {
  return clampDepth(depth) * DEPTH_TUNING.firstClearShardPerLevel;
}

export function finalStageId(): string {
  const last = CHAPTERS[CHAPTERS.length - 1];
  return last?.stages[last.stages.length - 1] ?? "";
}
