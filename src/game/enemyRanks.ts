import type { Entity, EntityId } from "../sim/core/entity";
import type { SimEventBus } from "../sim/core/events";

export type EnemyRank = "elite" | "boss";

export function enemyRank(e: Entity): EnemyRank | null {
  if (e.kind !== "enemy") return null;
  const a = e.archetype.toLowerCase();
  if (a.includes("boss")) return "boss";
  if (a.startsWith("elite") || e.maxArmor > 0) return "elite";
  return null;
}

export interface RankTracker {
  get(id: EntityId): EnemyRank | undefined;
  dispose(): void;
}

export function trackEnemyRanks(bus: SimEventBus, getEntity: (id: EntityId) => Entity | undefined): RankTracker {
  const ranks = new Map<EntityId, EnemyRank>();
  const offs = [
    bus.on("spawn", (e) => {
      const ent = getEntity(e.id);
      const rank = ent ? enemyRank(ent) : null;
      if (rank) ranks.set(e.id, rank);
    }),
    bus.on("despawn", (e) => ranks.delete(e.id)),
    bus.on("runStart", () => ranks.clear()),
  ];
  return {
    get: (id) => ranks.get(id),
    dispose: () => {
      for (const off of offs) off();
      ranks.clear();
    },
  };
}
