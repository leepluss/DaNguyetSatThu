import type { ArenaConfig, WaveConfig } from "../../data/arenas";
import { secondsToTicks } from "../core/constants";
import { randomUnit } from "../core/vec";
import type { World } from "../core/world";

export type DirectorPhase = "idle" | "rest" | "fighting" | "clear";

export interface DirectorState {
  phase: DirectorPhase;
  waveIndex: number;
  timer: number;
  paused: boolean;
}

const dir = { x: 0, z: 0 };
const pos = { x: 0, z: 0 };

export class Director {
  phase: DirectorPhase = "idle";
  waveIndex = -1;
  timer = 0;
  paused = false;
  private arena: ArenaConfig | null;
  private readonly world: World;
  private readonly rngNext: () => number;

  constructor(world: World, arena: ArenaConfig | null) {
    this.world = world;
    this.arena = arena;
    this.rngNext = () => world.rng.next();
  }

  get waveTotal(): number {
    return this.arena ? this.arena.waves.length : 0;
  }

  get aliveInWave(): number {
    if (this.waveIndex < 0) return 0;
    let n = 0;
    for (const e of this.world.entities()) {
      if (e.kind === "enemy" && e.wave === this.waveIndex) n++;
    }
    return n;
  }

  get arenaConfig(): ArenaConfig | null {
    return this.arena;
  }

  setArena(arena: ArenaConfig | null): void {
    this.arena = arena;
  }

  reset(arena: ArenaConfig): void {
    this.arena = arena;
    this.phase = "rest";
    this.waveIndex = -1;
    this.timer = secondsToTicks(arena.firstWaveDelaySec);
    this.paused = false;
  }

  stop(): void {
    this.phase = "idle";
    this.waveIndex = -1;
    this.timer = 0;
    this.paused = false;
  }

  getState(): DirectorState {
    return { phase: this.phase, waveIndex: this.waveIndex, timer: this.timer, paused: this.paused };
  }

  setState(s: DirectorState): void {
    this.phase = s.phase;
    this.waveIndex = s.waveIndex;
    this.timer = s.timer;
    this.paused = s.paused;
  }

  skipWave(): void {
    const arena = this.arena;
    if (!arena || this.phase === "idle" || this.phase === "clear") return;
    if (this.phase === "fighting") {
      for (const e of Array.from(this.world.entities())) {
        if (e.kind === "enemy" && e.wave === this.waveIndex) this.world.despawn(e.id, "removed");
      }
    }
    this.advanceWave(arena);
  }

  update(): void {
    const arena = this.arena;
    if (!arena || this.paused) return;
    switch (this.phase) {
      case "rest":
        if (this.timer > 0) this.timer--;
        if (this.timer <= 0) this.advanceWave(arena);
        return;
      case "fighting":
        if (this.aliveInWave > 0) return;
        if (this.waveIndex + 1 >= arena.waves.length) {
          this.markClear();
        } else {
          this.phase = "rest";
          this.timer = secondsToTicks(arena.waveRestSec);
        }
        return;
      default:
        return;
    }
  }

  private advanceWave(arena: ArenaConfig): void {
    const next = this.waveIndex + 1;
    const wave = arena.waves[next];
    if (!wave) {
      this.waveIndex = arena.waves.length - 1;
      this.markClear();
      return;
    }
    this.waveIndex = next;
    this.phase = "fighting";
    const count = this.spawnWave(arena, wave, next);
    this.world.emit({
      type: "wave",
      tick: this.world.tick,
      index: next,
      total: arena.waves.length,
      count,
    });
  }

  private markClear(): void {
    this.phase = "clear";
    if (this.world.run.state.phase === "idle") this.world.emit({ type: "arenaClear", tick: this.world.tick });
  }

  private spawnWave(arena: ArenaConfig, wave: WaveConfig, index: number): number {
    const world = this.world;
    const center = world.nearestAlivePlayer(0, 0);
    const cx = center ? center.x : 0;
    const cz = center ? center.z : 0;
    let total = 0;
    for (const g of wave.groups) {
      const pack = Math.max(1, Math.floor(g.packSize));
      let left = Math.max(0, Math.floor(g.count));
      while (left > 0) {
        const n = Math.min(pack, left);
        left -= n;
        randomUnit(this.rngNext, dir);
        const dist = world.rng.range(arena.spawnRingMin, arena.spawnRingMax);
        world.clampToArena(cx + dir.x * dist, cz + dir.z * dist, 1.5, pos);
        const px = pos.x;
        const pz = pos.z;
        for (let i = 0; i < n; i++) {
          let x = px;
          let z = pz;
          if (n > 1) {
            randomUnit(this.rngNext, dir);
            const r = world.rng.range(0.3, arena.packSpread);
            x += dir.x * r;
            z += dir.z * r;
          }
          world.clampToArena(x, z, 1, pos);
          world.spawnEnemy(g.archetype, pos.x, pos.z, index);
          total++;
        }
      }
    }
    return total;
  }
}
