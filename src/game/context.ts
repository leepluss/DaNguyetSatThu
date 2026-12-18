import type { Scene } from "@babylonjs/core/scene";
import type { WeaponStyle } from "../data/gearLook";
import type { EntityId, PlayerEntity, Entity } from "../sim/core/entity";
import type { SimEventBus } from "../sim/core/events";
import type { PlayerId } from "../sim/core/input";
import type { MetaApi, Quality, RunLoot } from "../meta/types";
import type { RunState } from "../sim/run/runState";
import type { CoopApi } from "../net/types";

export interface SimView {
  readonly tick: number;
  getEntity(id: EntityId): Entity | undefined;
  entities(): Iterable<Entity>;
  getPlayerEntity(playerId: PlayerId): PlayerEntity | undefined;
  readonly arenaHalfSize: number;
  readonly run: { readonly state: Readonly<RunState> };
}

export interface GameActions {
  chooseReward(index: number): void;
  restartRun(): void;
  startRun(stageId: string, depth?: number): void;
  returnToCamp(): void;
  setPaused(paused: boolean): void;
  setSlowMo?(scale: number): void;
}

export type AppMode = "loading" | "camp" | "run";

export interface AppState {
  readonly mode: AppMode;
  readonly stageId: string;
  readonly lastLoot: RunLoot | null;
  readonly gfx?: { readonly tier: Quality; readonly scale: number } | null;
  onMode(fn: (mode: AppMode) => void): () => void;
}

export interface GearView {
  readonly weapon: WeaponStyle | null;
  readonly weaponTier: number;
  readonly weaponGlow: number;
  readonly blades: Float32Array;
  charmPosition(): { x: number; y: number; z: number } | null;
}

export interface ViewApi {
  readonly scene: Scene;
  getDisplayPosition(id: EntityId): { x: number; z: number } | null;
  worldToScreen(x: number, y: number, z: number, out: { x: number; y: number }): boolean;
  addTrauma(amount: number): void;
  getGear?(id: EntityId): GearView | null;
}

export interface StageControl {
  enterCamp(): void;
  leaveCamp(): void;
  setQuality(q: Quality): void;
}

export interface PresentationContext {
  bus: SimEventBus;
  sim: SimView;
  view: ViewApi;
  readonly localPlayer: PlayerId;
  coop: CoopApi;
  uiRoot: HTMLElement;
  canvas: HTMLCanvasElement;
  actions: GameActions;
  meta: MetaApi;
  app: AppState;
  auto?: AutoPlayApi;
}

export interface AutoPlayApi {
  readonly on: boolean;
  readonly available: boolean;
  set(on: boolean): void;
  onChange(fn: (on: boolean) => void): () => void;
}

export interface PresentationModule {
  update(dtSeconds: number): void;
  dispose(): void;
}
