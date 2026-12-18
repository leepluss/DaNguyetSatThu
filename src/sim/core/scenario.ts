import type { ArenaConfig } from "../../data/arenas";
import type { HeroLook } from "../../data/gearLook";
import type { MetaBonus } from "../../data/metaStats";
import type { StageConfig } from "../../data/stages";
import { clearHazards } from "../run/hazards";
import type { PlayerId } from "./input";
import type { World, WorldOptions } from "./world";

export interface PlayerSlot {
  playerId: PlayerId;
  heroId: string;
  bonus?: MetaBonus | null;
  look?: HeroLook | null;
}

export function worldOptionsFor(arena: ArenaConfig, seed: number): WorldOptions {
  return { seed, arenaHalfSize: arena.halfSize, gridCellSize: arena.gridCellSize, arena };
}

function spawnPlayers(world: World, players: ReadonlyArray<PlayerSlot>): void {
  players.forEach((p, i) => {
    const e = world.spawnPlayer(p.playerId, p.heroId, (i - (players.length - 1) / 2) * 1.5, 0);
    if (p.look) e.look = { ...p.look };
  });
}

export function setupTrial(world: World, arena: ArenaConfig, players: ReadonlyArray<PlayerSlot>): void {
  spawnPlayers(world, players);
  world.director.reset(arena);
}

export function restartTrial(world: World, arena: ArenaConfig, players: ReadonlyArray<PlayerSlot>): void {
  const ids: number[] = [];
  for (const e of world.entities()) ids.push(e.id);
  for (const id of ids) world.despawn(id, "removed");
  setupTrial(world, arena, players);
}

export function setupSandbox(world: World, arena: ArenaConfig, players: ReadonlyArray<PlayerSlot>): void {
  spawnPlayers(world, players);

  const margin = 2;
  const lim = arena.halfSize - margin;
  const safe2 = arena.spawnSafeRadius * arena.spawnSafeRadius;
  for (let i = 0; i < arena.enemyCount; i++) {
    let x = 0;
    let z = 0;
    let placed = false;
    for (let attempt = 0; attempt < 32 && !placed; attempt++) {
      x = world.rng.range(-lim, lim);
      z = world.rng.range(-lim, lim);
      placed = x * x + z * z >= safe2;
    }
    if (!placed) {
      x = lim;
      z = lim;
    }
    world.spawnEnemy(arena.enemyArchetype, x, z);
  }
}

export function worldOptionsForStage(stage: StageConfig, seed: number): WorldOptions {
  return { seed, arenaHalfSize: stage.rooms[0]?.halfSize ?? 16, gridCellSize: 2 };
}

export function setupRun(world: World, stage: StageConfig, players: ReadonlyArray<PlayerSlot>, depth = 0): void {
  world.run.start(stage, players, depth);
}

export function restartRun(world: World, stage: StageConfig, players: ReadonlyArray<PlayerSlot>, depth = 0): void {
  const ids: number[] = [];
  for (const e of world.entities()) ids.push(e.id);
  for (const id of ids) world.despawn(id, "removed");
  clearHazards(world);
  setupRun(world, stage, players, depth);
}
