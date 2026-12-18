import type { HeroLook } from "../../data/gearLook";
import type { PlayerMods } from "../../data/rewards";
import type { PlayerId } from "./input";

export type EntityId = number;

export type EntityKind = "player" | "enemy" | "projectile";

export type Team = "heroes" | "monsters";

export interface EntityBase {
  readonly id: EntityId;
  readonly kind: EntityKind;
  team: Team;
  x: number;
  z: number;
  vx: number;
  vz: number;
  fx: number;
  fz: number;
  radius: number;
  prevX: number;
  prevZ: number;
  prevFx: number;
  prevFz: number;
}

export interface PlayerEntity extends EntityBase {
  readonly kind: "player";
  readonly playerId: PlayerId;
  heroId: string;
  look: HeroLook;
  hp: number;
  maxHp: number;
  mass: number;
  moveSpeed: number;
  buttons: number;
  prevButtons: number;
  aimX: number;
  aimZ: number;

  action: PlayerAction;
  moveId: string;
  actionTick: number;
  actionSeq: number;
  dashCharges: number;
  dashRechargeTicks: number;
  cooldowns: [number, number, number];
  gauge: number;
  eclipseTicks: number;
  combo: number;
  comboTicks: number;
  invulnTicks: number;
  hitstopTicks: number;

  actionSpeed: number;
  chainNext: string;
  chainTicks: number;
  bufferButton: number;
  bufferTicks: number;
  lungeDist: number;
  hitWindow: number;
  hitWindowStopped: boolean;
  hitIds: EntityId[];
  projFired: boolean;
  aimTargetId: EntityId;
  pursuitLeft: number;
  pursuitVisited: EntityId[];
  kbX: number;
  kbZ: number;

  mods: PlayerMods;
  orbAngle: number;
  reviveTicks: number;

  rallyHp: number;
  rallyHoldTicks: number;
  regenDelayTicks: number;
  regenAcc: number;
  calmLeft: number;
}

export type PlayerAction = "none" | "attack" | "dash" | "skill" | "hurt" | "dead";

export type EnemyState = "spawn" | "idle" | "chase" | "windup" | "strike" | "recover" | "stagger";

export interface EnemyEntity extends EntityBase {
  readonly kind: "enemy";
  archetype: string;
  hp: number;
  maxHp: number;
  mass: number;
  moveSpeed: number;

  state: EnemyState;
  stateTick: number;
  stateSeq: number;
  attackId: string;
  markTicks: number;
  armor: number;
  maxArmor: number;
  hitstopTicks: number;

  wave: number;
  targetId: EntityId;
  stateDuration: number;
  attackCd: number;
  hasToken: boolean;
  tokenTicks: number;
  armorRegenTicks: number;
  orbitSign: number;
  hitIds: EntityId[];
  kbX: number;
  kbZ: number;

  slowTicks: number;
  slowAmount: number;
  poisonTicks: number;
  poisonDps: number;
  poisonSourceId: EntityId;
  poisonAcc: number;
  orbCdTicks: number;
  bossPhase: number;
  aiCounter: number;

  lockX?: number;
  lockZ?: number;
  lockOn?: boolean;
  chainLeft?: number;
}

export interface ProjectileEntity extends EntityBase {
  readonly kind: "projectile";
  ownerId: EntityId;
  ttl: number;
  projType: string;
  hitIds: EntityId[];
}

export type Entity = PlayerEntity | EnemyEntity | ProjectileEntity;

export type BodyEntity = PlayerEntity | EnemyEntity;

export function isBody(e: Entity): e is BodyEntity {
  return e.kind !== "projectile";
}

export type InterpKeys = "prevX" | "prevZ" | "prevFx" | "prevFz";
