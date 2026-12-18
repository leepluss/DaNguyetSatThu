import type { Quality } from "./quality";

export interface AutoLevel {
  readonly tier: Quality;
  readonly scale: number;
}

export const AUTO_LADDER: readonly AutoLevel[] = [
  { tier: "high", scale: 1 },
  { tier: "mid", scale: 1 },
  { tier: "mid", scale: 0.85 },
  { tier: "low", scale: 1 },
  { tier: "low", scale: 0.85 },
];

export interface DeviceHints {
  mobile: boolean;
  cores: number;
  memoryGb: number;
  gpu: string;
}

const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function autoStartTier(h: DeviceHints): Quality {
  if (SOFTWARE_GPU.test(h.gpu)) return "low";
  const weak = (h.cores > 0 && h.cores <= 4) || (h.memoryGb > 0 && h.memoryGb <= 3);
  if (h.mobile) return weak ? "low" : "mid";
  return weak ? "mid" : "high";
}

export function ladderIndexOf(tier: Quality): number {
  const i = AUTO_LADDER.findIndex((l) => l.tier === tier);
  return i < 0 ? 0 : i;
}

export function autoTargetFps(fpsCap: number): number {
  return fpsCap > 0 ? Math.min(60, fpsCap) : 60;
}

export interface AutoTuning {
  windowSec: number;
  slowRatio: number;
  slowWindows: number;
  fastRatio: number;
  upHoldSec: number;
  upHoldMaxSec: number;
  failSec: number;
  settleSec: number;
  stallMs: number;
}

export const AUTO_TUNING: AutoTuning = {
  windowSec: 2,
  slowRatio: 0.8,
  slowWindows: 3,
  fastRatio: 0.93,
  upHoldSec: 20,
  upHoldMaxSec: 160,
  failSec: 12,
  settleSec: 3,
  stallMs: 250,
};

export class AutoQualityGovernor {
  private idx: number;
  private readonly ceiling: number;
  private frames = 0;
  private elapsed = 0;
  private settle: number;
  private slowCount = 0;
  private fastSec = 0;
  private upHold: number;
  private sinceUp = Number.POSITIVE_INFINITY;

  private readonly tune: AutoTuning;

  constructor(start: number, ceiling = start, tune: AutoTuning = AUTO_TUNING) {
    this.tune = tune;
    this.ceiling = clampIndex(ceiling);
    this.idx = Math.max(this.ceiling, clampIndex(start));
    this.settle = tune.settleSec;
    this.upHold = tune.upHoldSec;
  }

  get index(): number {
    return this.idx;
  }

  get level(): AutoLevel {
    return AUTO_LADDER[this.idx]!;
  }

  hold(sec = this.tune.settleSec): void {
    this.resetWindow();
    this.slowCount = 0;
    this.settle = Math.max(this.settle, sec);
  }

  sample(dtMs: number, targetFps: number): number | null {
    if (!(dtMs > 0) || !(targetFps > 0)) return null;
    if (dtMs > this.tune.stallMs) {
      this.resetWindow();
      return null;
    }
    const dt = dtMs / 1000;
    if (this.sinceUp !== Number.POSITIVE_INFINITY) {
      this.sinceUp += dt;
      if (this.sinceUp > this.tune.failSec) this.sinceUp = Number.POSITIVE_INFINITY;
    }
    if (this.settle > 0) {
      this.settle -= dt;
      return null;
    }
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed < this.tune.windowSec) return null;

    const fps = this.frames / this.elapsed;
    const span = this.elapsed;
    this.resetWindow();
    if (fps < targetFps * this.tune.slowRatio) {
      this.fastSec = 0;
      if (++this.slowCount < this.tune.slowWindows) return null;
      return this.down();
    }
    this.slowCount = 0;
    if (fps < targetFps * this.tune.fastRatio) {
      this.fastSec = 0;
      return null;
    }
    this.fastSec += span;
    if (this.fastSec < this.upHold || this.idx <= this.ceiling) return null;
    return this.move(this.idx - 1, true);
  }

  private down(): number | null {
    if (this.idx >= AUTO_LADDER.length - 1) {
      this.slowCount = 0;
      return null;
    }
    if (this.sinceUp !== Number.POSITIVE_INFINITY) this.upHold = Math.min(this.tune.upHoldMaxSec, this.upHold * 2);
    return this.move(this.idx + 1, false);
  }

  private move(to: number, up: boolean): number {
    this.idx = clampIndex(to);
    this.slowCount = 0;
    this.fastSec = 0;
    this.sinceUp = up ? 0 : Number.POSITIVE_INFINITY;
    this.settle = this.tune.settleSec;
    return this.idx;
  }

  private resetWindow(): void {
    this.frames = 0;
    this.elapsed = 0;
  }
}

function clampIndex(i: number): number {
  return Math.min(AUTO_LADDER.length - 1, Math.max(0, Math.floor(Number.isFinite(i) ? i : 0)));
}
