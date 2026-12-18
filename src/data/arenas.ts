export interface WaveGroup {
  archetype: string;
  count: number;
  packSize: number;
}

export interface WaveConfig {
  groups: WaveGroup[];
}

export interface ArenaConfig {
  halfSize: number;
  gridCellSize: number;
  waves: WaveConfig[];
  spawnRingMin: number;
  spawnRingMax: number;
  packSpread: number;
  firstWaveDelaySec: number;
  waveRestSec: number;

  enemyCount: number;
  enemyArchetype: string;
  spawnSafeRadius: number;
}

export const TRIAL_ARENA: ArenaConfig = {
  halfSize: 18,
  gridCellSize: 2,
  waves: [
    { groups: [{ archetype: "swarm", count: 8, packSize: 4 }] },
    {
      groups: [
        { archetype: "swarm", count: 12, packSize: 6 },
        { archetype: "shooter", count: 3, packSize: 1 },
      ],
    },
    {
      groups: [
        { archetype: "swarm", count: 14, packSize: 7 },
        { archetype: "shooter", count: 4, packSize: 2 },
        { archetype: "charger", count: 2, packSize: 1 },
      ],
    },
    {
      groups: [
        { archetype: "swarm", count: 18, packSize: 6 },
        { archetype: "shooter", count: 5, packSize: 1 },
        { archetype: "charger", count: 3, packSize: 1 },
      ],
    },
    {
      groups: [
        { archetype: "elite", count: 1, packSize: 1 },
        { archetype: "swarm", count: 26, packSize: 6 },
        { archetype: "shooter", count: 6, packSize: 2 },
        { archetype: "charger", count: 4, packSize: 1 },
      ],
    },
  ],
  spawnRingMin: 9,
  spawnRingMax: 13,
  packSpread: 1.6,
  firstWaveDelaySec: 1,
  waveRestSec: 1.5,
  enemyCount: 6,
  enemyArchetype: "dummy",
  spawnSafeRadius: 4,
};

export const SANDBOX_ARENA: ArenaConfig = TRIAL_ARENA;
