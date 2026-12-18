export class Spring2 {
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  private readonly decay: number;
  private readonly omegaD: number;
  private readonly w2: number;

  constructor(omega: number, damping: number) {
    const zeta = Math.min(0.999, Math.max(0.01, damping));
    this.decay = zeta * omega;
    this.omegaD = omega * Math.sqrt(1 - zeta * zeta);
    this.w2 = omega * omega;
  }

  get peakPerSpeed(): number {
    const t = Math.atan2(this.omegaD, this.decay) / this.omegaD;
    return (Math.exp(-this.decay * t) * Math.sin(this.omegaD * t)) / this.omegaD;
  }

  step(dt: number): void {
    if (dt <= 0 || !this.active) return;
    const a = this.decay;
    const wd = this.omegaD;
    const e = Math.exp(-a * dt);
    const c = Math.cos(wd * dt);
    const s = Math.sin(wd * dt);
    const x = this.x, vx = this.vx, z = this.z, vz = this.vz;
    this.x = e * (x * c + ((vx + a * x) / wd) * s);
    this.vx = e * (vx * c - ((a * vx + this.w2 * x) / wd) * s);
    this.z = e * (z * c + ((vz + a * z) / wd) * s);
    this.vz = e * (vz * c - ((a * vz + this.w2 * z) / wd) * s);
    if (Math.abs(this.x) + Math.abs(this.z) < 1e-4 && Math.abs(this.vx) + Math.abs(this.vz) < 1e-3) this.reset();
  }

  get active(): boolean {
    return this.x !== 0 || this.z !== 0 || this.vx !== 0 || this.vz !== 0;
  }

  reset(): void {
    this.x = this.z = this.vx = this.vz = 0;
  }
}
