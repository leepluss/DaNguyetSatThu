import { describe, expect, it } from "vitest";
import { LOOK_AHEAD, lookAheadTarget, screenOffset } from "./lookAhead";

const STILL = { vx: 0, vz: 0, moveSpeed: 6 };
const RECT = { left: 0, top: 0, width: 1280, height: 720 };

function lead(u: number, v: number, fwdX = 0, fwdZ = 1): { x: number; z: number } {
  const out = { x: 0, z: 0 };
  lookAheadTarget({ u, v }, STILL, fwdX, fwdZ, out);
  return out;
}

describe("screenOffset", () => {
  it("đo con trỏ so với tâm màn hình theo nửa chiều cao, trục v hướng lên", () => {
    const o = { u: 9, v: 9 };
    expect(screenOffset(640, 360, RECT, o)).toBe(true);
    expect(o.u).toBeCloseTo(0);
    expect(o.v).toBeCloseTo(0);
    screenOffset(1280, 0, RECT, o);
    expect(o.u).toBeCloseTo(640 / 360);
    expect(o.v).toBeCloseTo(1);
    screenOffset(740, 460, { left: 100, top: 100, width: 1280, height: 720 }, o);
    expect(o.u).toBeCloseTo(0);
    expect(o.v).toBeCloseTo(0);
    expect(screenOffset(0, 0, { left: 0, top: 0, width: 0, height: 0 }, o)).toBe(false);
  });
});

describe("lookAheadTarget", () => {
  it("con trỏ gần tâm: camera giữ nhân vật ở giữa", () => {
    const r = lead(0.1, -0.1);
    expect(r.x).toBe(0);
    expect(r.z).toBe(0);
  });

  it("con trỏ ra mép: camera dời tối đa về phía con trỏ", () => {
    const right = lead(1.5, 0);
    expect(right.x).toBeCloseTo(LOOK_AHEAD.mouse);
    expect(right.z).toBeCloseTo(0);
    const up = lead(0, 1);
    expect(up.x).toBeCloseTo(0);
    expect(up.z).toBeCloseTo(LOOK_AHEAD.mouse);
    const down = lead(0, -1);
    expect(down.z).toBeCloseTo(-LOOK_AHEAD.mouse);
  });

  it("dời tăng dần theo khoảng cách con trỏ tới tâm", () => {
    const a = lead(0.4, 0).x;
    const b = lead(0.7, 0).x;
    const c = lead(1, 0).x;
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(c).toBeCloseTo(LOOK_AHEAD.mouse);
  });

  it("camera quay hướng khác thì trục màn hình xoay theo", () => {
    const up = lead(0, 1, 1, 0);
    expect(up.x).toBeCloseTo(LOOK_AHEAD.mouse);
    expect(up.z).toBeCloseTo(0);
    const right = lead(1, 0, 1, 0);
    expect(right.x).toBeCloseTo(0);
    expect(right.z).toBeCloseTo(-LOOK_AHEAD.mouse);
  });

  it("không có chuột: dời theo hướng chạy, tỉ lệ với tốc độ, tối đa khi chạy hết tốc", () => {
    const out = { x: 0, z: 0 };
    lookAheadTarget(null, { vx: 6, vz: 0, moveSpeed: 6 }, 0, 1, out);
    expect(out.x).toBeCloseTo(LOOK_AHEAD.run);
    expect(out.z).toBeCloseTo(0);
    lookAheadTarget(null, { vx: 0, vz: -3, moveSpeed: 6 }, 0, 1, out);
    expect(out.z).toBeCloseTo(-LOOK_AHEAD.run / 2);
    lookAheadTarget(null, { vx: 20, vz: 20, moveSpeed: 6 }, 0, 1, out);
    expect(Math.hypot(out.x, out.z)).toBeCloseTo(LOOK_AHEAD.run);
    lookAheadTarget(null, STILL, 0, 1, out);
    expect(out).toEqual({ x: 0, z: 0 });
  });
});
