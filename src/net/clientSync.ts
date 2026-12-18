import { SIM_DT } from "../sim/core/constants";
import type { EntityId } from "../sim/core/entity";
import type { SimEvent, SimEventBus } from "../sim/core/events";
import { applySnapshot } from "../sim/core/snapshot";
import type { WorldSnapshot } from "../sim/core/snapshot";
import type { World } from "../sim/core/world";
import { applyDelta, cloneSnapshot } from "./delta";
import { SNAP_EVERY_TICKS } from "./hostSync";
import type { SnapMsg } from "./protocol";

const SNAP_INTERVAL_SEC = SNAP_EVERY_TICKS * SIM_DT;

export class ClientSync {
  private base: WorldSnapshot | null = null;
  private readonly seen = new Set<EntityId>();
  private readonly old = new Map<EntityId, [number, number, number, number]>();
  private sinceSnap = 0;
  received = 0;

  private readonly world: World;
  private readonly bus: SimEventBus;

  constructor(world: World, bus: SimEventBus) {
    this.world = world;
    this.bus = bus;
  }

  get synced(): boolean {
    return this.base !== null;
  }

  get tick(): number {
    return this.base ? this.base.tick : -1;
  }

  reset(): void {
    this.base = null;
    this.seen.clear();
    this.sinceSnap = 0;
  }

  markSeen(id: EntityId): void {
    this.seen.add(id);
  }

  apply(msg: SnapMsg): boolean {
    if (msg.full) this.base = cloneSnapshot(msg.full);
    else if (msg.delta && this.base) applyDelta(this.base, msg.delta);
    else return false;

    const w = this.world;
    const old = this.old;
    old.clear();
    for (const e of w.entities()) old.set(e.id, [e.x, e.z, e.fx, e.fz]);
    applySnapshot(w, this.base);
    for (const e of w.entities()) {
      const o = old.get(e.id);
      if (!o) continue;
      e.prevX = o[0];
      e.prevZ = o[1];
      e.prevFx = o[2];
      e.prevFz = o[3];
    }
    this.sinceSnap = 0;
    this.received++;

    const ev: SimEvent[] = Array.isArray(msg.ev) ? msg.ev : [];
    for (const e of ev) {
      if (e.type === "spawn") this.seen.add(e.id);
      else if (e.type === "despawn") this.seen.delete(e.id);
    }
    if (ev.length) this.bus.dispatch(ev);

    let extra: SimEvent[] | null = null;
    for (const e of w.entities()) {
      if (this.seen.has(e.id)) continue;
      this.seen.add(e.id);
      (extra ??= []).push({ type: "spawn", tick: w.tick, id: e.id, kind: e.kind, x: e.x, z: e.z });
    }
    if (extra) this.bus.dispatch(extra);
    if (this.seen.size > w.entityCount) {
      for (const id of Array.from(this.seen)) if (!w.getEntity(id)) this.seen.delete(id);
    }
    return true;
  }

  advance(dtSeconds: number): void {
    this.sinceSnap += dtSeconds;
  }

  get alpha(): number {
    return Math.min(this.sinceSnap / SNAP_INTERVAL_SEC, 0.999999);
  }
}
