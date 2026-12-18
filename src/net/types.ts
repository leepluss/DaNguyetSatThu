import type { PlayerId } from "../sim/core/input";

export interface PeerLink {
  send(data: string): void;
  onMessage(fn: (data: string) => void): () => void;
  onClose(fn: () => void): () => void;
  close(): void;
  readonly open: boolean;
  readonly bufferedAmount: number;
}

export interface HostInvite {
  readonly code: string;
  accept(answerCode: string): Promise<PeerLink>;
  cancel(): void;
}

export interface GuestAnswer {
  readonly code: string;
  readonly link: Promise<PeerLink>;
  cancel(): void;
}

export type CoopRole = "solo" | "host" | "client";

export type CoopStatus = "idle" | "lobby" | "starting" | "inRun";

export interface LobbyMember {
  playerId: PlayerId;
  name: string;
  power: number;
  local: boolean;
  pingMs: number;
}

export interface CoopState {
  readonly role: CoopRole;
  readonly status: CoopStatus;
  readonly localPlayer: PlayerId;
  readonly members: readonly LobbyMember[];
}

export const MAX_PLAYERS = 4;

export interface CoopApi {
  readonly state: CoopState;
  onChange(fn: () => void): () => void;
  onNotice(fn: (key: string, params?: Record<string, string | number>) => void): () => void;

  readonly name: string;
  setName(name: string): void;

  createInvite(): Promise<HostInvite>;
  join(offerCode: string): Promise<GuestAnswer>;
  leave(): void;
  kick(playerId: PlayerId): void;
}

export const PLAYER_COLORS: readonly string[] = ["#d23a3a", "#6fb7e8", "#e2b33c", "#a77be0"];
