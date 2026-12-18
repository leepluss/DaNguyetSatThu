import { hitEnemy, hitPlayer, hitSpec } from "../combat/damage";
import type { EntityId, Team } from "../core/entity";
import type { World } from "../core/world";

export interface Hazard {
  id: number;
  kind: string;
  hits: Team;
  sourceId: EntityId;
  x: number;
  z: number;
  radius: number;
  delayTicks: number;
  damage: number;
  knockback: number;
  hitstop: number;
  stagger: number;
  weight: 0 | 1 | 2;
  moveId: string;
  bornTick?: number;
}

export type HazardSpawn = Omit<Hazard, "id">;

export function addHazard(world: World, spec: HazardSpawn): number {
  const id = world.nextHazardId++;
  const h: Hazard = { ...spec, id, delayTicks: Math.max(0, Math.floor(spec.delayTicks)), bornTick: world.tick };
  world.hazards.push(h);
  world.emit({
    type: "hazard",
    tick: world.tick,
    hazardId: id,
    phase: "warn",
    kind: h.kind,
    x: h.x,
    z: h.z,
    radius: h.radius,
    ticks: h.delayTicks,
    hits: h.hits,
  });
  return id;
}

const due: Hazard[] = [];
const targets: EntityId[] = [];

export function updateHazards(world: World): void {
  const list = world.hazards;
  if (list.length === 0) return;
  due.length = 0;
  let w = 0;
  for (const h of list) {
    if (h.bornTick !== world.tick && --h.delayTicks <= 0) due.push(h);
    else list[w++] = h;
  }
  list.length = w;
  if (due.length === 0) return;
  const batch = due.slice();
  due.length = 0;
  for (const h of batch) strike(world, h);
}

function strike(world: World, h: Hazard): void {
  world.emit({
    type: "hazard",
    tick: world.tick,
    hazardId: h.id,
    phase: "strike",
    kind: h.kind,
    x: h.x,
    z: h.z,
    radius: h.radius,
    ticks: 0,
    hits: h.hits,
  });

  targets.length = 0;
  for (const e of world.entities()) {
    if (e.kind === "projectile" || e.team !== h.hits) continue;
    const dx = e.x - h.x;
    const dz = e.z - h.z;
    const r = h.radius + e.radius;
    if (dx * dx + dz * dz <= r * r) targets.push(e.id);
  }
  if (targets.length === 0) return;
  const ids = targets.slice();
  targets.length = 0;

  const src = h.sourceId !== 0 ? world.getEntity(h.sourceId) : undefined;
  const attacker = src && src.kind === "player" && src.action !== "dead" ? src : undefined;

  for (const id of ids) {
    const e = world.getEntity(id);
    if (!e || e.kind === "projectile") continue;
    if (e.kind === "player") {
      hitPlayer(world, h.sourceId, h.x, h.z, e, h.damage, h.knockback, h.hitstop, h.weight, h.moveId);
    } else {
      hitSpec.moveId = h.moveId;
      hitSpec.damage = h.damage;
      hitSpec.knockback = h.knockback;
      hitSpec.stagger = h.stagger;
      hitSpec.hitstop = h.hitstop;
      hitSpec.weight = h.weight;
      hitSpec.gauge = 0;
      hitSpec.markBonus = 0;
      hitSpec.dirX = 0;
      hitSpec.dirZ = 0;
      hitEnemy(world, attacker, h.sourceId, h.x, h.z, e, hitSpec);
    }
  }
}

export function clearHazards(world: World): void {
  world.hazards.length = 0;
}
