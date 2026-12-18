import { describe, expect, it } from "vitest";
import { ECLIPSE_RING, openScale, ringScale } from "./eclipseRing";

describe("vòng Huyết Nguyệt trên sàn", () => {
  it("nét đứt nằm đúng bán kính tầm sóng", () => {
    expect(ringScale(9.4) * 0.94).toBeCloseTo(9.4, 6);
  });

  it("mở vòng: bắt đầu nhỏ, vọt nhẹ rồi về đúng cỡ", () => {
    expect(openScale(0)).toBeCloseTo(ECLIPSE_RING.openFrom, 6);
    expect(openScale(1)).toBe(1);
    expect(openScale(5)).toBe(1);
    let peak = 0;
    for (let t = 0; t <= 1; t += 0.01) peak = Math.max(peak, openScale(t));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.15);
  });
});
