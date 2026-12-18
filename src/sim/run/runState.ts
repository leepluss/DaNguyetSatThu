import type { RoomKind } from "../../data/stages";
import type { MetaBonus } from "../../data/metaStats";
import type { EntityId } from "../core/entity";

export type RunPhase = "idle" | "fighting" | "reward" | "door" | "victory" | "defeat";

export interface RewardChoice {
  rewardId: string;
  level: number;
}

export interface RunPlayerState {
  rewards: Record<string, number>;
  order: string[];
  offer: RewardChoice[] | null;
  bonus?: MetaBonus | null;
}

export interface RunStats {
  ticks: number;
  kills: number;
  damageDealt: number;
  damageTaken: number;
  maxCombo: number;
  roomsCleared: number;
  killsBy: Record<string, number>;
}

export interface RunResult {
  victory: boolean;
  stars: boolean[];
}

export interface RunState {
  phase: RunPhase;
  stageId: string;
  depth: number;
  roomIndex: number;
  roomTotal: number;
  roomKind: RoomKind;
  roomVariant: number;
  phaseTicks: number;
  doorX: number;
  doorZ: number;
  enemyHpMul: number;
  enemyDamageMul: number;
  enemySpeedMul: number;
  gaugeGainMul: number;
  traitTimer: number;
  bossId: EntityId;
  players: Record<number, RunPlayerState>;
  stats: RunStats;
  result: RunResult | null;
}

export function emptyRunStats(): RunStats {
  return { ticks: 0, kills: 0, damageDealt: 0, damageTaken: 0, maxCombo: 0, roomsCleared: 0, killsBy: {} };
}

export function createRunState(): RunState {
  return {
    phase: "idle",
    stageId: "",
    depth: 0,
    roomIndex: 0,
    roomTotal: 0,
    roomKind: "normal",
    roomVariant: 0,
    phaseTicks: 0,
    doorX: 0,
    doorZ: 0,
    enemyHpMul: 1,
    enemyDamageMul: 1,
    enemySpeedMul: 1,
    gaugeGainMul: 1,
    traitTimer: 0,
    bossId: 0,
    players: {},
    stats: emptyRunStats(),
    result: null,
  };
}
