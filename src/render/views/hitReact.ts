import { ENEMIES } from "../../data/enemies";
import type { HitEvent } from "../../sim/core/events";
import { Spring2 } from "../spring";

export interface HitImpulse {
  dirX: number;
  dirZ: number;
  power: number;
  armored: boolean;
  heavy: boolean;
  crit: boolean;
}

export const POWER_BY_WEIGHT = [0.5, 0.75, 1] as const;
export const CRIT_POWER_MUL = 1.2;

const NO_REACT = new Set(["poison"]);

type HitFields = Pick<HitEvent, "x" | "z" | "dirX" | "dirZ" | "moveId" | "weight" | "crit" | "armored">;

export function impulseFromHit(e: HitFields, centre: { x: number; z: number } | null): HitImpulse | null {
  if (NO_REACT.has(e.moveId)) return null;
  let dx = e.dirX;
  let dz = e.dirZ;
  let len = Math.hypot(dx, dz);
  if (len < 1e-6 && centre) {
    dx = centre.x - e.x;
    dz = centre.z - e.z;
    len = Math.hypot(dx, dz);
  }
  if (len < 1e-6) return null;
  const power = (POWER_BY_WEIGHT[e.weight] ?? POWER_BY_WEIGHT[0]) * (e.crit ? CRIT_POWER_MUL : 1);
  return { dirX: dx / len, dirZ: dz / len, power, armored: e.armored, heavy: e.weight === 2, crit: e.crit };
}

export interface ReactionScales {
  recoil: number;
  fling: number;
}

export function reactionScales(archetype: string): ReactionScales {
  const stats = (ENEMIES as unknown as Record<string, { mass?: unknown; knockbackScale?: unknown } | undefined>)[archetype];
  const mass = typeof stats?.mass === "number" && stats.mass > 0 ? stats.mass : 1;
  const kb = typeof stats?.knockbackScale === "number" && stats.knockbackScale >= 0 ? stats.knockbackScale : 1;
  return { recoil: Math.pow(mass, -0.25), fling: kb };
}

export const RECOIL = {
  lean: 0.34,
  maxLean: 0.45,
  omega: 24,
  damping: 0.5,
  armoredMul: 0.8,
  slidePerRad: 0.3,
  squashPerRad: 0.35,
};

export class Recoil extends Spring2 {
  constructor() {
    super(RECOIL.omega, RECOIL.damping);
  }

  kick(imp: HitImpulse, scale = 1): void {
    const a = RECOIL.lean * imp.power * scale * (imp.armored ? RECOIL.armoredMul : 1);
    this.x += imp.dirX * a;
    this.z += imp.dirZ * a;
    const m = Math.hypot(this.x, this.z);
    if (m > RECOIL.maxLean) {
      const k = RECOIL.maxLean / m;
      this.x *= k;
      this.z *= k;
    }
  }

  update(dt: number): void {
    this.step(dt);
  }
}

export function toLocal(wx: number, wz: number, yaw: number, out: { x: number; z: number }): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  out.x = wx * c - wz * s;
  out.z = wx * s + wz * c;
}

export const FLING = {
  speed: 7,
  groundDrag: 5,
  airDrag: 1.2,
  hopHeavy: 2.4,
  hopHeavyCrit: 3.4,
  hopCrit: 1.6,
  gravity: 16,
  landKeep: 0.5,
};

export class Fling {
  readonly airtime: number;
  private vx: number;
  private vz: number;
  private vy: number;
  private y = 0;
  private airborne: boolean;

  constructor(imp: HitImpulse, scale: number) {
    const k = Math.max(0, scale);
    const speed = FLING.speed * imp.power * k;
    this.vx = imp.dirX * speed;
    this.vz = imp.dirZ * speed;
    const hop = imp.heavy ? (imp.crit ? FLING.hopHeavyCrit : FLING.hopHeavy) : imp.crit ? FLING.hopCrit : 0;
    this.vy = hop * Math.min(1, k);
    this.airborne = this.vy > 0;
    this.airtime = (2 * this.vy) / FLING.gravity;
  }

  get height(): number {
    return this.y;
  }

  get moving(): boolean {
    return this.airborne || Math.abs(this.vx) + Math.abs(this.vz) > 0.02;
  }

  step(dt: number, pos: { x: number; z: number }, limit: number): void {
    if (dt <= 0 || !this.moving) return;
    const drag = this.airborne ? FLING.airDrag : FLING.groundDrag;
    const e = Math.exp(-drag * dt);
    const f = (1 - e) / drag;
    pos.x += this.vx * f;
    pos.z += this.vz * f;
    this.vx *= e;
    this.vz *= e;
    if (this.airborne) {
      this.y += this.vy * dt - 0.5 * FLING.gravity * dt * dt;
      this.vy -= FLING.gravity * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.airborne = false;
        this.vx *= FLING.landKeep;
        this.vz *= FLING.landKeep;
      }
    }
    if (pos.x > limit || pos.x < -limit) {
      pos.x = Math.max(-limit, Math.min(limit, pos.x));
      this.vx = 0;
    }
    if (pos.z > limit || pos.z < -limit) {
      pos.z = Math.max(-limit, Math.min(limit, pos.z));
      this.vz = 0;
    }
    if (!this.moving) this.vx = this.vz = 0;
  }
}
