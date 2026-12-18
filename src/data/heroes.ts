export interface HeroStats {
  radius: number;
  moveSpeed: number;
  maxHp: number;
  mass: number;
  critChance: number;
  critMultiplier: number;
}

export const HEROES = {
  daLiem: {
    radius: 0.45,
    moveSpeed: 6.5,
    maxHp: 160,
    mass: 1,
    critChance: 0.12,
    critMultiplier: 1.6,
  },
} satisfies Record<string, HeroStats>;

export type HeroId = keyof typeof HEROES;

export const DEFAULT_HERO: HeroId = "daLiem";

export function getHeroStats(id: string): HeroStats {
  const stats = (HEROES as Record<string, HeroStats>)[id];
  if (!stats) throw new Error(`Không có hero "${id}" trong src/data/heroes.ts`);
  return stats;
}
