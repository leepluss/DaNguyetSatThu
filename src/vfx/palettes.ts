export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Palette {
  edge: Rgb;
  mid: Rgb;
  core: Rgb;
}

function rgb(r: number, g: number, b: number): Rgb {
  return { r, g, b };
}

export const PALETTES = {
  blood: { edge: rgb(0.32, 0.0, 0.03), mid: rgb(0.95, 0.06, 0.12), core: rgb(1.15, 0.92, 0.92) },
  bloodMoon: { edge: rgb(0.55, 0.0, 0.02), mid: rgb(1.3, 0.1, 0.08), core: rgb(1.4, 0.95, 0.75) },
  moon: { edge: rgb(0.45, 0.04, 0.08), mid: rgb(0.85, 0.75, 0.8), core: rgb(1.2, 1.2, 1.25) },
  ice: { edge: rgb(0.0, 0.18, 0.25), mid: rgb(0.15, 0.85, 0.85), core: rgb(0.9, 1.15, 1.15) },
  fire: { edge: rgb(0.45, 0.06, 0.0), mid: rgb(1.25, 0.45, 0.05), core: rgb(1.4, 1.15, 0.7) },
  poison: { edge: rgb(0.12, 0.02, 0.16), mid: rgb(0.5, 0.18, 0.6), core: rgb(0.95, 0.8, 1.0) },
  shadow: { edge: rgb(0.05, 0.0, 0.08), mid: rgb(0.3, 0.05, 0.35), core: rgb(0.75, 0.35, 0.8) },
  bone: { edge: rgb(0.2, 0.17, 0.14), mid: rgb(0.65, 0.6, 0.52), core: rgb(1.0, 0.97, 0.9) },
  frost: { edge: rgb(0.02, 0.1, 0.3), mid: rgb(0.35, 0.7, 1.25), core: rgb(0.95, 1.1, 1.3) },
  volt: { edge: rgb(0.35, 0.25, 0.02), mid: rgb(1.25, 1.05, 0.3), core: rgb(1.35, 1.35, 1.2) },
  venom: { edge: rgb(0.02, 0.16, 0.02), mid: rgb(0.35, 1.0, 0.2), core: rgb(0.9, 1.25, 0.75) },
  wood: { edge: rgb(0.14, 0.07, 0.02), mid: rgb(0.45, 0.7, 0.15), core: rgb(0.95, 1.1, 0.6) },

  crystal: { edge: rgb(0.03, 0.3, 0.34), mid: rgb(0.1, 0.75, 0.78), core: rgb(0.85, 1.25, 1.2) },
  tide: { edge: rgb(0.0, 0.03, 0.08), mid: rgb(0.05, 0.24, 0.42), core: rgb(0.62, 0.82, 0.92) },
  toxic: { edge: rgb(0.02, 0.08, 0.02), mid: rgb(0.16, 0.4, 0.08), core: rgb(0.55, 0.85, 0.25) },
  pod: { edge: rgb(0.08, 0.1, 0.04), mid: rgb(0.42, 0.52, 0.24), core: rgb(0.9, 1.05, 0.6) },
  sporeGlow: { edge: rgb(0.08, 0.3, 0.02), mid: rgb(0.5, 1.1, 0.15), core: rgb(1.1, 1.3, 0.6) },
  sick: { edge: rgb(0.2, 0.22, 0.0), mid: rgb(0.75, 0.72, 0.08), core: rgb(1.05, 1.05, 0.45) },
  bile: { edge: rgb(0.1, 0.1, 0.0), mid: rgb(0.45, 0.48, 0.08), core: rgb(0.85, 0.85, 0.35) },
  shade: { edge: rgb(0.02, 0.0, 0.04), mid: rgb(0.2, 0.03, 0.28), core: rgb(1.0, 0.08, 0.1) },
  shadeCut: { edge: rgb(0.16, 0.0, 0.26), mid: rgb(1.0, 0.04, 0.08), core: rgb(1.3, 0.55, 0.5) },
  dust: { edge: rgb(0.07, 0.06, 0.05), mid: rgb(0.26, 0.23, 0.19), core: rgb(0.46, 0.42, 0.36) },
  crack: { edge: rgb(0.2, 0.16, 0.12), mid: rgb(0.1, 0.08, 0.06), core: rgb(0.02, 0.015, 0.01) },
  stone: { edge: rgb(0.04, 0.03, 0.02), mid: rgb(0.22, 0.19, 0.16), core: rgb(0.6, 0.55, 0.48) },
  steel: { edge: rgb(0.06, 0.07, 0.08), mid: rgb(0.45, 0.48, 0.52), core: rgb(1.15, 1.18, 1.2) },
  guard: { edge: rgb(0.4, 0.18, 0.02), mid: rgb(1.25, 0.8, 0.3), core: rgb(1.4, 1.3, 1.0) },
} satisfies Record<string, Palette>;

export type PaletteName = keyof typeof PALETTES;

export function midColor(name: PaletteName): Rgb {
  return PALETTES[name].mid;
}

export function enemyPalette(archetype: string): PaletteName {
  switch (archetype) {
    case "shooter":
      return "ice";
    case "elite":
      return "shadow";
    case "boss":
      return "wood";
    case "spore":
      return "venom";
    case "crawler":
    case "shardling":
    case "geomancer":
    case "elite2":
      return "crystal";
    case "leaper":
    case "golem":
      return "bone";
    case "boss2":
      return "shadeCut";
    case "drowned":
    case "tidecaller":
    case "elite3":
    case "boss3":
      return "tide";
    case "harpooner":
    case "shieldGuard":
      return "steel";
    case "bloater":
      return "sick";
    default:
      return "poison";
  }
}
