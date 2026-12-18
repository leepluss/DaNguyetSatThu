import type { Entity, EntityId, PlayerEntity } from "../sim/core/entity";
import type { SimEventBus } from "../sim/core/events";
import type { PlayerId } from "../sim/core/input";

interface SimRead {
  getEntity(id: EntityId): Entity | undefined;
  getPlayerEntity(playerId: PlayerId): PlayerEntity | undefined;
}

export const CAMERA_KICK = {
  deal: [0, 0.12, 0.28] as const,
  hurt: [0.14, 0.2, 0.3] as const,
  critMul: 1.3,
};

export type CameraKick = (dirX: number, dirZ: number, peak: number) => void;

export function bindCameraKicks(bus: SimEventBus, sim: SimRead, localPlayer: () => PlayerId, kick: CameraKick): () => void {
  const mine = (sourceId: EntityId, myId: EntityId): boolean => {
    if (sourceId === myId) return true;
    const s = sim.getEntity(sourceId);
    return s?.kind === "projectile" && s.ownerId === myId;
  };
  return bus.on("hit", (e) => {
    const p = sim.getPlayerEntity(localPlayer());
    if (!p) return;
    if (e.targetId === p.id) {
      if (e.damage > 0) kick(e.dirX, e.dirZ, CAMERA_KICK.hurt[e.weight]);
      return;
    }
    const peak = CAMERA_KICK.deal[e.weight] * (e.crit ? CAMERA_KICK.critMul : 1);
    if (!(peak > 0) || !mine(e.sourceId, p.id)) return;
    let dx = e.dirX;
    let dz = e.dirZ;
    if (dx === 0 && dz === 0) {
      dx = e.x - p.x;
      dz = e.z - p.z;
    }
    kick(dx, dz, peak);
  });
}
