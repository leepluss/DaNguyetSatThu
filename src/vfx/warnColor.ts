import type { WarnColor } from "../meta/types";
import type { Rgb } from "./palettes";

const YELLOW: Rgb = { r: 1.0, g: 0.84, b: 0.06 };
const YELLOW_KIND: Record<string, Rgb> = {
  spore: { r: 1.0, g: 0.74, b: 0.04 },
  crystal: { r: 1.0, g: 0.9, b: 0.2 },
  tide: { r: 1.0, g: 0.8, b: 0.12 },
  bloat: { r: 1.0, g: 0.7, b: 0.02 },
  shadow: { r: 0.98, g: 0.86, b: 0.14 },
  quake: { r: 1.0, g: 0.76, b: 0.05 },
};

let mode: WarnColor = "red";

export function setWarnColor(next: WarnColor): void {
  mode = next;
}

export function warnColor(): WarnColor {
  return mode;
}

export function enemyWarnColor(red: Rgb, kind?: string): Rgb {
  if (mode !== "yellow") return red;
  return (kind ? YELLOW_KIND[kind] : undefined) ?? YELLOW;
}
