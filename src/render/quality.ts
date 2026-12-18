import type { Quality } from "../meta/types";
import type { OutlineMode } from "./outline/outline";
import type { ShadowMode } from "./shadows";

export type { Quality } from "../meta/types";

export interface QualityPreset {
  shadow: ShadowMode;
  outline: OutlineMode;
  ratioScale: number;
  minRatio: number;
  maxRatio: number;
  decor: boolean;
}

export const QUALITY_PRESETS: Record<Quality, QualityPreset> = {
  low: { shadow: "off", outline: "hull", ratioScale: 0.7, minRatio: 0.75, maxRatio: 1.5, decor: false },
  mid: { shadow: "disc", outline: "hull", ratioScale: 1, minRatio: 1, maxRatio: 2, decor: true },
  high: { shadow: "high", outline: "hull", ratioScale: 1, minRatio: 1, maxRatio: 2.5, decor: true },
};

export function parseQuality(v: string | null | undefined): Quality | null {
  return v === "low" || v === "mid" || v === "high" ? v : null;
}

export const MIN_SCALED_RATIO = 0.6;

export const MOBILE_MAX_RATIO: Readonly<Record<Quality, number>> = { low: 1.15, mid: 1.5, high: 2 };

export function renderPixelRatio(q: Quality, devicePixelRatio: number, scale = 1, mobile = false): number {
  const p = QUALITY_PRESETS[q];
  const dpr = devicePixelRatio > 0 && Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1;
  const cap = mobile ? Math.min(p.maxRatio, MOBILE_MAX_RATIO[q]) : p.maxRatio;
  const base = Math.min(cap, Math.max(p.minRatio, dpr * p.ratioScale));
  if (!(scale < 1) || !(scale > 0)) return base;
  return Math.max(Math.min(base, MIN_SCALED_RATIO), base * scale);
}

export function hardwareScalingFor(q: Quality, devicePixelRatio: number, scale = 1, mobile = false): number {
  return 1 / renderPixelRatio(q, devicePixelRatio, scale, mobile);
}

export function coarsePointerOnly(): boolean {
  if (typeof matchMedia !== "function") return false;
  return matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
}
