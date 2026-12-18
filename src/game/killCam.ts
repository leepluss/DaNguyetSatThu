import type { SimEventBus } from "../sim/core/events";
import type { Entity, EntityId } from "../sim/core/entity";
import { trackEnemyRanks } from "./enemyRanks";

export type KillMoment = "elite" | "room" | "boss";

interface MomentDef {
  hold: number;
  ease: number;
  slow: number;
  zoom: number;
  rank: number;
}

export const KILL_MOMENTS: Readonly<Record<KillMoment, MomentDef>> = {
  elite: { hold: 0.1, ease: 0.2, slow: 0.4, zoom: 0.05, rank: 1 },
  room: { hold: 0.28, ease: 0.32, slow: 0.25, zoom: 0.08, rank: 2 },
  boss: { hold: 0.55, ease: 0.5, slow: 0.12, zoom: 0.13, rank: 3 },
};

const ZOOM_IN = 0.07;

function smooth(k: number): number {
  const t = Math.min(1, Math.max(0, k));
  return t * t * (3 - 2 * t);
}

export class KillCam {
  private def: MomentDef | null = null;
  private t = 0;
  private kind: KillMoment | null = null;

  trigger(kind: KillMoment): boolean {
    const def = KILL_MOMENTS[kind];
    if (this.def && def.rank < this.def.rank) return false;
    this.def = def;
    this.kind = kind;
    this.t = 0;
    return true;
  }

  get active(): KillMoment | null {
    return this.kind;
  }

  update(dt: number): void {
    if (!this.def) return;
    this.t += Math.max(0, dt);
    if (this.t >= this.def.hold + this.def.ease) {
      this.def = null;
      this.kind = null;
    }
  }

  get timeScale(): number {
    const d = this.def;
    if (!d) return 1;
    if (this.t <= d.hold) return d.slow;
    return d.slow + (1 - d.slow) * smooth((this.t - d.hold) / d.ease);
  }

  get zoom(): number {
    const d = this.def;
    if (!d) return 0;
    const inK = smooth(this.t / ZOOM_IN);
    const outK = this.t <= d.hold ? 0 : smooth((this.t - d.hold) / d.ease);
    return d.zoom * inK * (1 - outK);
  }

  reset(): void {
    this.def = null;
    this.kind = null;
    this.t = 0;
  }
}

const ROOM_KILL_WINDOW = 0.6;

export function bindKillMoments(
  bus: SimEventBus,
  getEntity: (id: EntityId) => Entity | undefined,
  onMoment: (kind: KillMoment) => void,
  now: () => number = () => performance.now() / 1000,
): () => void {
  const ranks = trackEnemyRanks(bus, getEntity);
  let lastKill = -Infinity;
  const roomDone = (): void => {
    if (now() - lastKill <= ROOM_KILL_WINDOW) onMoment("room");
  };
  const offs = [
    bus.on("hit", (e) => {
      if (!e.killed) return;
      const target = getEntity(e.targetId);
      if (target && target.kind !== "enemy") return;
      lastKill = now();
      const rank = ranks.get(e.targetId);
      if (rank) onMoment(rank);
    }),
    bus.on("roomClear", roomDone),
    bus.on("arenaClear", roomDone),
    bus.on("runStart", () => {
      lastKill = -Infinity;
    }),
  ];
  return () => {
    for (const off of offs) off();
    ranks.dispose();
  };
}
