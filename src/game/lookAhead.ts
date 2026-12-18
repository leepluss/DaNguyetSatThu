export const LOOK_AHEAD = {
  mouse: 2.2,
  deadZone: 0.2,
  full: 1,
  run: 1.6,
};

export interface ScreenOffset {
  u: number;
  v: number;
}

export interface Mover {
  vx: number;
  vz: number;
  moveSpeed: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function screenOffset(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  out: ScreenOffset,
): boolean {
  if (!(rect.width > 0 && rect.height > 0)) return false;
  const half = rect.height / 2;
  out.u = (clientX - (rect.left + rect.width / 2)) / half;
  out.v = (rect.top + half - clientY) / half;
  return true;
}

export function lookAheadTarget(
  pointer: ScreenOffset | null,
  p: Mover,
  fwdX: number,
  fwdZ: number,
  out: { x: number; z: number },
): void {
  out.x = 0;
  out.z = 0;
  if (pointer) {
    const r = Math.hypot(pointer.u, pointer.v);
    const m = LOOK_AHEAD.mouse * smoothstep(LOOK_AHEAD.deadZone, LOOK_AHEAD.full, r);
    if (!(m > 0)) return;
    const du = pointer.u / r;
    const dv = pointer.v / r;
    out.x = (du * fwdZ + dv * fwdX) * m;
    out.z = (-du * fwdX + dv * fwdZ) * m;
    return;
  }
  const s = Math.hypot(p.vx, p.vz);
  if (s < 0.1 || !(p.moveSpeed > 0)) return;
  const m = LOOK_AHEAD.run * Math.min(1, s / p.moveSpeed);
  out.x = (p.vx / s) * m;
  out.z = (p.vz / s) * m;
}
