import type { EquipSlot, ItemInstance } from "../data/equipment";
import type { MetaBonus, StatSheet } from "../data/metaStats";
import type { RunStats } from "../sim/run/runState";

export const SAVE_VERSION = 2;

export type Quality = "low" | "mid" | "high";
export type QualitySetting = "auto" | Quality;
export type Lang = "vi" | "en";
export type CameraMotionSetting = "auto" | "full" | "reduced" | "off";
export const CAMERA_MOTION_SETTINGS: readonly CameraMotionSetting[] = ["auto", "full", "reduced", "off"];
export type WarnColor = "red" | "yellow";
export const WARN_COLOR_SETTINGS: readonly WarnColor[] = ["red", "yellow"];

export interface Settings {
  sfxVolume: number;
  musicVolume: number;
  quality: QualitySetting;
  lang: Lang;
  vibration: boolean;
  showStats: boolean;
  fpsCap: FpsCap;
  touchScale: number;
  cameraMotion: CameraMotionSetting;
  brightness: number;
  warnColor: WarnColor;
}

export type FpsCap = 0 | 30 | 60;

export const TOUCH_SCALE_MIN = 0.8;
export const TOUCH_SCALE_MAX = 1.4;
export const TOUCH_SCALE_STEP = 0.05;

export const BRIGHTNESS_MIN = 0.6;
export const BRIGHTNESS_MAX = 1.5;
export const BRIGHTNESS_STEP = 0.05;

export interface StageRecord {
  stars: boolean[];
  clears: number;
  bestTicks: number;
}

export interface SaveData {
  version: number;
  gold: number;
  crystal: number;
  shard: number;
  items: ItemInstance[];
  equipped: Record<EquipSlot, number | null>;
  sigils: Record<string, number>;
  stages: Record<string, StageRecord>;
  depths: Record<string, number>;
  milestones: Record<string, boolean>;
  settings: Settings;
  nextUid: number;
  lootSeed: number;
  runs: number;

  codex: CodexData;
  chest: ChestData;
  seen: Record<string, boolean>;
}

export interface CodexData {
  kills: Record<string, number>;
  items: Record<string, number>;
  memories: Record<string, boolean>;
}

export interface ChestData {
  opened: number;
  sinceEpic: number;
}

export interface RunLoot {
  gold: number;
  shard: number;
  crystal: number;
  items: ItemInstance[];
  salvaged: { item: ItemInstance; gold: number }[];
  newStars: number[];
  firstClear: boolean;
  memories: string[];
  depth: number;
  depthFirst: boolean;
}

export type ChestResult =
  | { ok: true; items: ItemInstance[]; salvaged: { item: ItemInstance; gold: number }[] }
  | { ok: false; reason: MetaFail };

export type MetaResult = { ok: true } | { ok: false; reason: MetaFail };

export type MetaFail =
  | "notFound"
  | "notEnoughGold"
  | "notEnoughShard"
  | "notEnoughCrystal"
  | "maxLevel"
  | "locked"
  | "equipped"
  | "alreadyClaimed"
  | "notReached"
  | "badData";

export interface SaveStorage {
  load(): Promise<string | null>;
  save(text: string): Promise<void>;
  clear(): Promise<void>;
}

export interface MetaApi {
  readonly data: Readonly<SaveData>;
  onChange(fn: () => void): () => void;

  sheet(): StatSheet;
  bonus(): MetaBonus;
  power(): number;
  itemSheet(item: ItemInstance, level?: number): StatSheet;

  getItem(uid: number): ItemInstance | undefined;
  isEquipped(uid: number): boolean;
  equip(uid: number): MetaResult;
  unequip(slot: EquipSlot): MetaResult;
  upgradeCost(uid: number): number;
  upgradeItem(uid: number): MetaResult;
  salvageValue(uid: number): number;
  salvageItem(uid: number): MetaResult;

  sigilLevel(id: string): number;
  sigilUnlocked(id: string): boolean;
  sigilCost(id: string): number;
  upgradeSigil(id: string): MetaResult;

  stageUnlocked(stageId: string): boolean;
  stageRecord(stageId: string): StageRecord | undefined;
  chapterStars(chapterId: number): number;
  milestoneClaimed(chapterId: number, stars: number): boolean;
  claimMilestone(chapterId: number, stars: number): MetaResult;
  applyRunResult(stageId: string, victory: boolean, stars: readonly boolean[], stats: RunStats, depth?: number): RunLoot;
  depthCleared(stageId: string): number;
  depthUnlocked(stageId: string): number;
  depthOpen(): boolean;

  chestCost(chestId: string, count: number): number;
  openChest(chestId: string, count: number): ChestResult;

  enemyKills(archetype: string): number;
  itemSeen(defId: string): number;
  memoryUnlocked(id: string): boolean;
  seen(id: string): boolean;
  markSeen(id: string): void;

  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void;
  exportString(): Promise<string>;
  importString(text: string): Promise<MetaResult>;
  resetAll(): void;
  flush(): Promise<void>;
}
