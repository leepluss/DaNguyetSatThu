import type { SimEvent } from "../sim/core/events";
import { emptyCommand } from "../sim/core/input";
import type { InputCommand, PlayerId } from "../sim/core/input";
import { snapshotWorld } from "../sim/core/snapshot";
import type { WorldSnapshot } from "../sim/core/snapshot";
import type { World } from "../sim/core/world";
import { diffSnapshot } from "./delta";
import { unpackCommand } from "./protocol";
import type { HostMsg, WireCommand } from "./protocol";

export const SNAP_EVERY_TICKS = 2;

const MAX_QUEUE = 6;

const MAX_BUFFERED = 512 * 1024;

interface Peer {
  send: (msg: HostMsg) => void;
  buffered: () => number;
  queue: InputCommand[];
  last: InputCommand;
  streaming: boolean;
  base: WorldSnapshot | null;
  events: SimEvent[];
  starved: number;
  merged: number;
}

export class HostSync {
  private readonly peers = new Map<PlayerId, Peer>();
  private lastSentTick = -Infinity;
  bytesSent = 0;

  addPeer(playerId: PlayerId, send: (msg: HostMsg) => void, buffered: () => number = () => 0): void {
    this.peers.set(playerId, {
      send,
      buffered,
      queue: [],
      last: emptyCommand(),
      streaming: false,
      base: null,
      events: [],
      starved: 0,
      merged: 0,
    });
  }

  removePeer(playerId: PlayerId): void {
    this.peers.delete(playerId);
  }

  hasPeer(playerId: PlayerId): boolean {
    return this.peers.has(playerId);
  }

  pushCommands(playerId: PlayerId, cmds: unknown): void {
    const p = this.peers.get(playerId);
    if (!p || !Array.isArray(cmds)) return;
    for (const w of cmds.slice(0, 64)) {
      const c = unpackCommand(w as WireCommand, emptyCommand());
      if (c) p.queue.push(c);
    }
  }

  fillCommands(frame: Map<PlayerId, InputCommand>): void {
    for (const [pid, p] of this.peers) {
      const q = p.queue;
      while (q.length > MAX_QUEUE) {
        const a = q.shift()!;
        const b = q[0]!;
        b.buttons |= a.buttons;
        if (!b.choice) b.choice = a.choice ?? 0;
        p.merged++;
      }
      let cmd = q.shift();
      if (!cmd) {
        p.starved++;
        cmd = { ...p.last, choice: 0 };
      }
      p.last = cmd;
      frame.set(pid, cmd);
    }
  }

  beginStream(): void {
    for (const p of this.peers.values()) {
      p.streaming = true;
      p.base = null;
      p.events = [];
      p.queue.length = 0;
      p.last = emptyCommand();
    }
    this.lastSentTick = -Infinity;
  }

  stopStream(): void {
    for (const p of this.peers.values()) {
      p.streaming = false;
      p.base = null;
      p.events = [];
      p.queue.length = 0;
    }
  }

  get streaming(): boolean {
    for (const p of this.peers.values()) if (p.streaming) return true;
    return false;
  }

  queueEvents(events: readonly SimEvent[]): void {
    if (events.length === 0) return;
    for (const p of this.peers.values()) if (p.streaming) for (const e of events) p.events.push(e);
  }

  flush(world: World, force = false): void {
    if (!this.streaming) return;
    if (!force && world.tick - this.lastSentTick < SNAP_EVERY_TICKS) return;
    this.lastSentTick = world.tick;
    let snap: WorldSnapshot | null = null;
    for (const p of this.peers.values()) {
      if (!p.streaming) continue;
      if (p.base && p.buffered() > MAX_BUFFERED) continue;
      snap ??= snapshotWorld(world);
      const msg: HostMsg = p.base
        ? { t: "snap", tick: snap.tick, delta: diffSnapshot(p.base, snap), ev: p.events }
        : { t: "snap", tick: snap.tick, full: snap, ev: p.events };
      p.base = snap;
      p.events = [];
      p.send(msg);
    }
  }

  stats(playerId: PlayerId): { queue: number; starved: number; merged: number } | null {
    const p = this.peers.get(playerId);
    return p ? { queue: p.queue.length, starved: p.starved, merged: p.merged } : null;
  }
}
