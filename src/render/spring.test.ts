import { describe, expect, it } from "vitest";
import { Spring2 } from "./spring";

describe("Spring2", () => {
  it("xung vận tốc: đỉnh bằng peakPerSpeed nhân vận tốc, rồi về đứng yên", () => {
    const s = new Spring2(18, 0.7);
    s.vx = 10;
    let peak = 0;
    for (let i = 0; i < 240; i++) {
      s.step(1 / 240);
      peak = Math.max(peak, s.x);
    }
    expect(peak).toBeCloseTo(10 * s.peakPerSpeed, 3);
    for (let i = 0; i < 120; i++) s.step(1 / 60);
    expect(s.active).toBe(false);
  });

  it("bước lớn hay nhỏ cho cùng kết quả", () => {
    const a = new Spring2(18, 0.7);
    const b = new Spring2(18, 0.7);
    a.vz = b.vz = 5;
    a.x = b.x = 0.2;
    a.step(0.25);
    for (let i = 0; i < 10; i++) b.step(0.025);
    expect(a.x).toBeCloseTo(b.x, 9);
    expect(a.z).toBeCloseTo(b.z, 9);
    expect(a.vz).toBeCloseTo(b.vz, 9);
  });
});
