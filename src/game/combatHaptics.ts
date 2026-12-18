import type { Entity, EntityId, PlayerEntity } from "../sim/core/entity";
import type { SimEventBus } from "../sim/core/events";
import type { PlayerId } from "../sim/core/input";
import { HAPTIC, haptic } from "../input/haptics";
import { trackEnemyRanks } from "./enemyRanks";

interface SimRead {
  getEntity(id: EntityId): Entity | undefined;
  getPlayerEntity(playerId: PlayerId): PlayerEntity | undefined;
}

export const HAPTIC_PATTERNS = {
  hurt: 25,
  hurtHeavy: 60,
  dealHeavy: 14,
  killElite: 40,
  killBoss: [60, 50, 60, 50, 110],
  eclipse: 45,
} as const;

export { enemyRank } from "./enemyRanks";

export function bindCombatHaptics(bus: SimEventBus, sim: SimRead, localPlayer: () => PlayerId): () => void {
  const ranks = trackEnemyRanks(bus, (id) => sim.getEntity(id));
  const me = (): PlayerEntity | undefined => sim.getPlayerEntity(localPlayer());
  const mine = (sourceId: EntityId, myId: EntityId): boolean => {
    if (sourceId === myId) return true;
    const s = sim.getEntity(sourceId);
    return s?.kind === "projectile" && s.ownerId === myId;
  };

  const offs = [
    bus.on("hit", (e) => {
      const p = me();
      if (!p) return;
      if (e.targetId === p.id) {
        if (e.damage <= 0) return;
        if (e.weight >= 2) haptic(HAPTIC_PATTERNS.hurtHeavy, HAPTIC.big);
        else haptic(HAPTIC_PATTERNS.hurt, HAPTIC.hurt);
        return;
      }
      if (!mine(e.sourceId, p.id)) return;
      const rank = e.killed ? ranks.get(e.targetId) : undefined;
      if (rank === "boss") haptic(HAPTIC_PATTERNS.killBoss, HAPTIC.killBoss);
      else if (rank === "elite") haptic(HAPTIC_PATTERNS.killElite, HAPTIC.killElite);
      else if (e.weight >= 2) haptic(HAPTIC_PATTERNS.dealHeavy, HAPTIC.dealHeavy);
    }),
    bus.on("eclipse", (e) => {
      const p = me();
      if (p && e.id === p.id && e.active) haptic(HAPTIC_PATTERNS.eclipse, HAPTIC.big);
    }),
    bus.on("actionStart", (e) => {
      const p = me();
      if (p && e.id === p.id && e.moveId === "eclipseFinisher") haptic(HAPTIC_PATTERNS.eclipse, HAPTIC.big);
    }),
  ];
  return () => {
    for (const off of offs) off();
    ranks.dispose();
  };
}
