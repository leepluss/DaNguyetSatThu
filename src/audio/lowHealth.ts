export const LOW_HP_FRAC = 0.3;
export const HEART_PERIOD = 1.05;
const BEATS: ReadonlyArray<readonly [number, number]> = [
  [0.12 * HEART_PERIOD, 1],
  [0.4 * HEART_PERIOD, 0.72],
];
const MUFFLE_MIN = 0.4;
const MUFFLE_MAX = 0.75;
const BEAT_MIN = 0.55;
const BEAT_MAX = 1;
const MUFFLE_STEP = 0.04;

export interface LowHealthOutputs {
  beat(volume: number): void;
  muffle(amount: number, seconds: number): void;
}

export class LowHealthAudio {
  private readonly out: LowHealthOutputs;
  private on = false;
  private t = 0;
  private next = 0;
  private muffled = 0;

  constructor(out: LowHealthOutputs) {
    this.out = out;
  }

  get active(): boolean {
    return this.on;
  }

  update(dt: number, frac: number | null, running: boolean): void {
    const low = running && frac !== null && frac > 0 && frac <= LOW_HP_FRAC;
    if (!low) {
      if (this.on) {
        this.on = false;
        this.muffled = 0;
        this.out.muffle(0, running ? 0.8 : 0.3);
      }
      return;
    }
    const danger = 1 - Math.min(1, (frac ?? 0) / LOW_HP_FRAC);
    const muffle = MUFFLE_MIN + (MUFFLE_MAX - MUFFLE_MIN) * danger;
    if (!this.on) {
      this.on = true;
      this.t = 0;
      this.next = 0;
      this.muffled = muffle;
      this.out.muffle(muffle, 0.6);
    } else if (Math.abs(muffle - this.muffled) >= MUFFLE_STEP) {
      this.muffled = muffle;
      this.out.muffle(muffle, 0.4);
    }
    const loud = BEAT_MIN + (BEAT_MAX - BEAT_MIN) * danger;
    if (dt > HEART_PERIOD * 0.5) {
      this.t = 0;
      this.next = 0;
      return;
    }
    this.t += Math.max(0, dt);
    if (this.t >= HEART_PERIOD) {
      this.t -= HEART_PERIOD;
      this.next = 0;
    }
    while (this.next < BEATS.length && this.t >= BEATS[this.next]![0]) {
      this.out.beat(loud * BEATS[this.next]![1]);
      this.next++;
    }
  }

  reset(): void {
    if (this.on) this.out.muffle(0, 0.2);
    this.on = false;
    this.muffled = 0;
  }
}
