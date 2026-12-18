import type { InputCommand, PlayerId } from "../sim/core/input";
import type { SimEventBus } from "../sim/core/events";
import type { World } from "../sim/core/world";
import { AutoPilot } from "./autoPilot";
import type { AutoPlayApi } from "./context";

const MANUAL_HOLD_MS = 700;

export type AutoPlayGate = (stageId: string) => boolean;

export class AutoPlayController implements AutoPlayApi {
  private readonly pilot: AutoPilot;
  private enabled = false;
  private allowed = false;
  private manualUntil = 0;
  private readonly listeners = new Set<(on: boolean) => void>();
  private readonly offs: Array<() => void>;

  constructor(bus: SimEventBus, gate: AutoPlayGate) {
    this.pilot = new AutoPilot(bus);
    this.offs = [bus.on("runStart", (e) => this.setAvailable(gate(e.stageId)))];
  }

  get on(): boolean {
    return this.enabled;
  }

  get available(): boolean {
    return this.allowed;
  }

  set(on: boolean): void {
    const next = on && this.allowed;
    if (next === this.enabled) return;
    this.enabled = next;
    this.manualUntil = 0;
    this.pilot.reset();
    this.notify();
  }

  setAvailable(allowed: boolean): void {
    if (allowed === this.allowed) return;
    this.allowed = allowed;
    if (!allowed && this.enabled) {
      this.enabled = false;
      this.manualUntil = 0;
      this.pilot.reset();
    }
    this.notify();
  }

  onChange(fn: (on: boolean) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  apply(cmd: InputCommand, world: World, pid: PlayerId, nowMs: number): void {
    if (!this.enabled) return;
    const manual = cmd.moveX !== 0 || cmd.moveZ !== 0 || cmd.buttons !== 0;
    if (manual) {
      this.manualUntil = nowMs + MANUAL_HOLD_MS;
      return;
    }
    if (nowMs < this.manualUntil) return;
    this.pilot.command(world, pid, cmd);
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.offs.length = 0;
    this.listeners.clear();
    this.pilot.dispose();
  }

  private notify(): void {
    for (const fn of this.listeners) fn(this.enabled);
  }
}
