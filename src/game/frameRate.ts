const JITTER_MS = 2;
const MEASURE_SEC = 1;

let rafCount = 0;
let rafElapsed = 0;
let measuredHz = 0;

export function displayHz(): number {
  return measuredHz;
}

export class FrameLimiter {
  cap = 0;
  private budget = 0;
  private pending = 0;

  tick(dtMs: number): number {
    const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
    measure(dt);
    this.pending += dt;
    if (this.cap > 0) {
      const min = 1000 / this.cap;
      this.budget += dt;
      if (this.budget < min - JITTER_MS) return -1;
      this.budget -= min;
      if (this.budget > min) this.budget = 0;
    } else {
      this.budget = 0;
    }
    const out = this.pending / 1000;
    this.pending = 0;
    return out;
  }
}

function measure(dtMs: number): void {
  if (dtMs <= 0 || dtMs > 100) return;
  rafCount++;
  rafElapsed += dtMs / 1000;
  if (rafElapsed < MEASURE_SEC) return;
  measuredHz = Math.round(rafCount / rafElapsed);
  rafCount = 0;
  rafElapsed = 0;
}
