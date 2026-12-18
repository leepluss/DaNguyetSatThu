import type { HeroLook } from "../data/gearLook";
import type { MetaBonus } from "../data/metaStats";
import type { SimEvent } from "../sim/core/events";
import type { InputCommand, PlayerId } from "../sim/core/input";
import { SNAPSHOT_VERSION } from "../sim/core/snapshot";
import type { WorldSnapshot } from "../sim/core/snapshot";
import type { SnapshotDelta } from "./delta";

export const PROTOCOL_VERSION = 2;

export const WIRE_VERSION = PROTOCOL_VERSION * 1000 + SNAPSHOT_VERSION;

export interface WireMember {
  playerId: PlayerId;
  name: string;
  power: number;
  pingMs: number;
}

export type WireCommand = [number, number, number, number, number, number];

export interface HelloMsg {
  t: "hello";
  v: number;
  name: string;
  power: number;
  bonus: MetaBonus | null;
  look?: HeroLook;
}

export interface CmdsMsg {
  t: "cmds";
  c: WireCommand[];
}

export interface ReadyMsg {
  t: "ready";
  stageId: string;
  bonus: MetaBonus | null;
  look?: HeroLook;
  power: number;
}

export interface ProfileMsg {
  t: "profile";
  name: string;
  power: number;
  bonus: MetaBonus | null;
  look?: HeroLook;
}

export interface PongMsg {
  t: "pong";
  at: number;
}

export interface LeaveMsg {
  t: "leave";
}

export type ClientMsg = HelloMsg | CmdsMsg | ReadyMsg | ProfileMsg | PongMsg | LeaveMsg;

export interface WelcomeMsg {
  t: "welcome";
  v: number;
  playerId: PlayerId;
}

export interface RejectMsg {
  t: "reject";
  reason: string;
}

export interface LobbyMsg {
  t: "lobby";
  members: WireMember[];
  inRun: boolean;
}

export interface PrepareMsg {
  t: "prepare";
  stageId: string;
}

export interface BeginMsg {
  t: "begin";
  stageId: string;
}

export interface SnapMsg {
  t: "snap";
  tick: number;
  full?: WorldSnapshot;
  delta?: SnapshotDelta;
  ev: SimEvent[];
}

export interface CampMsg {
  t: "camp";
}

export interface PingMsg {
  t: "ping";
  at: number;
}

export interface KickMsg {
  t: "kick";
}

export type HostMsg = WelcomeMsg | RejectMsg | LobbyMsg | PrepareMsg | BeginMsg | SnapMsg | CampMsg | PingMsg | KickMsg;

function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function packCommand(c: InputCommand): WireCommand {
  return [r3(c.moveX), r3(c.moveZ), r3(c.aimX), r3(c.aimZ), c.buttons | 0, (c.choice ?? 0) | 0];
}

export function unpackCommand(w: unknown, out: InputCommand): InputCommand | null {
  if (!Array.isArray(w) || w.length < 6) return null;
  const n = (i: number): number => {
    const v = w[i];
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  };
  out.moveX = n(0);
  out.moveZ = n(1);
  out.aimX = n(2);
  out.aimZ = n(3);
  out.buttons = n(4) | 0;
  out.choice = n(5) | 0;
  return out;
}

export function parseMsg<T extends { t: string }>(data: string): T | null {
  try {
    const m = JSON.parse(data) as unknown;
    if (m && typeof m === "object" && typeof (m as { t?: unknown }).t === "string") return m as T;
  } catch {
  }
  return null;
}

export function cleanName(name: unknown, fallback: string): string {
  if (typeof name !== "string") return fallback;
  // eslint-disable-next-line no-control-regex
  const s = name.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 16);
  return s.length > 0 ? s : fallback;
}
