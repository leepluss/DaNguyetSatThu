import type { RoomKind } from "../../data/stages";
import type { RewardChoice, RunStats } from "../run/runState";
import type { EntityId, EntityKind, Team } from "./entity";

export type DespawnReason = "removed" | "expired" | "outOfBounds" | "killed";

export type SkillSlot = "attack" | "dash" | "skill1" | "skill2" | "skill3" | "ultimate";

export interface SpawnEvent {
  type: "spawn";
  tick: number;
  id: EntityId;
  kind: EntityKind;
  x: number;
  z: number;
}

export interface DespawnEvent {
  type: "despawn";
  tick: number;
  id: EntityId;
  reason: DespawnReason;
}

export interface HitEvent {
  type: "hit";
  tick: number;
  sourceId: EntityId;
  targetId: EntityId;
  damage: number;
  crit: boolean;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  moveId: string;
  weight: 0 | 1 | 2;
  backstab: boolean;
  marked: boolean;
  armored: boolean;
  killed: boolean;
}

export type HitShape =
  | { kind: "arc"; radius: number; angleDeg: number }
  | { kind: "circle"; radius: number; forward: number }
  | { kind: "rect"; length: number; width: number };

export interface ActionStartEvent {
  type: "actionStart";
  tick: number;
  id: EntityId;
  slot: SkillSlot;
  moveId: string;
  dirX: number;
  dirZ: number;
}

export interface SwingEvent {
  type: "swing";
  tick: number;
  id: EntityId;
  moveId: string;
  hitIndex: number;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  shape: HitShape;
  ticks: number;
}

export interface TelegraphEvent {
  type: "telegraph";
  tick: number;
  id: EntityId;
  attackId: string;
  shape: HitShape;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  ticks: number;
  attached: boolean;
}

export interface BlinkEvent {
  type: "blink";
  tick: number;
  id: EntityId;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
}

export interface MarkEvent {
  type: "mark";
  tick: number;
  targetId: EntityId;
  sourceId: EntityId;
}

export interface ArmorBreakEvent {
  type: "armorBreak";
  tick: number;
  id: EntityId;
}

export interface ComboEvent {
  type: "combo";
  tick: number;
  id: EntityId;
  count: number;
  tier: number;
  tierUp: boolean;
  dropped: boolean;
}

export interface EclipseEvent {
  type: "eclipse";
  tick: number;
  id: EntityId;
  active: boolean;
}

export interface WaveEvent {
  type: "wave";
  tick: number;
  index: number;
  total: number;
  count: number;
}

export interface ArenaClearEvent {
  type: "arenaClear";
  tick: number;
}

export interface DeathEvent {
  type: "death";
  tick: number;
  id: EntityId;
  killerId: EntityId | null;
}

export interface SkillStartEvent {
  type: "skillStart";
  tick: number;
  casterId: EntityId;
  slot: SkillSlot;
  skillId: string;
  dirX: number;
  dirZ: number;
}

export interface RunStartEvent {
  type: "runStart";
  tick: number;
  stageId: string;
  roomTotal: number;
  traits: string[];
}

export interface RoomEnterEvent {
  type: "roomEnter";
  tick: number;
  index: number;
  total: number;
  kind: RoomKind;
  halfSize: number;
  variant: number;
}

export interface RoomClearEvent {
  type: "roomClear";
  tick: number;
  index: number;
  kind: RoomKind;
}

export interface RewardOfferEvent {
  type: "rewardOffer";
  tick: number;
  playerId: number;
  choices: RewardChoice[];
  rare: boolean;
}

export interface RewardPickedEvent {
  type: "rewardPicked";
  tick: number;
  playerId: number;
  entityId: EntityId;
  rewardId: string;
  level: number;
}

export interface DoorOpenEvent {
  type: "doorOpen";
  tick: number;
  x: number;
  z: number;
}

export interface HazardEvent {
  type: "hazard";
  tick: number;
  hazardId: number;
  phase: "warn" | "strike";
  kind: string;
  x: number;
  z: number;
  radius: number;
  ticks: number;
  hits: Team;
}

export interface StatusEvent {
  type: "status";
  tick: number;
  targetId: EntityId;
  kind: "slow" | "poison";
  ticks: number;
}

export type HealSource = "kill" | "room" | "reward" | "regen" | "rally";

export interface HealEvent {
  type: "heal";
  tick: number;
  id: EntityId;
  amount: number;
  source: HealSource;
}

export interface ChainEvent {
  type: "chain";
  tick: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
}

export interface BossPhaseEvent {
  type: "bossPhase";
  tick: number;
  id: EntityId;
  phase: number;
}

export interface RunEndEvent {
  type: "runEnd";
  tick: number;
  victory: boolean;
  stars: boolean[];
  stats: RunStats;
}

export interface ReviveEvent {
  type: "revive";
  tick: number;
  id: EntityId;
  playerId: number;
  byId: EntityId;
  hp: number;
}

export type SimEvent =
  | RunStartEvent
  | ReviveEvent
  | RoomEnterEvent
  | RoomClearEvent
  | RewardOfferEvent
  | RewardPickedEvent
  | DoorOpenEvent
  | HazardEvent
  | StatusEvent
  | HealEvent
  | ChainEvent
  | BossPhaseEvent
  | RunEndEvent
  | SpawnEvent
  | DespawnEvent
  | HitEvent
  | DeathEvent
  | SkillStartEvent
  | ActionStartEvent
  | SwingEvent
  | TelegraphEvent
  | BlinkEvent
  | MarkEvent
  | ArmorBreakEvent
  | ComboEvent
  | EclipseEvent
  | WaveEvent
  | ArenaClearEvent;

export type SimEventType = SimEvent["type"];

export type SimEventOf<T extends SimEventType> = Extract<SimEvent, { type: T }>;

export type SimEventListener<T extends SimEventType> = (event: SimEventOf<T>) => void;

export class SimEventBus {
  private readonly byType = new Map<SimEventType, Array<(e: SimEvent) => void>>();
  private readonly any: Array<(e: SimEvent) => void> = [];

  on<T extends SimEventType>(type: T, listener: SimEventListener<T>): () => void {
    let list = this.byType.get(type);
    if (!list) {
      list = [];
      this.byType.set(type, list);
    }
    const fn = listener as (e: SimEvent) => void;
    list.push(fn);
    return () => removeItem(list, fn);
  }

  onAny(listener: (e: SimEvent) => void): () => void {
    this.any.push(listener);
    return () => removeItem(this.any, listener);
  }

  dispatch(events: readonly SimEvent[]): void {
    for (const e of events) {
      const list = this.byType.get(e.type);
      if (list) for (const fn of list.slice()) fn(e);
      for (const fn of this.any.slice()) fn(e);
    }
  }

  clear(): void {
    this.byType.clear();
    this.any.length = 0;
  }
}

function removeItem<T>(list: T[], item: T): void {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
}
