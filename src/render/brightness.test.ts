import { describe, expect, it } from "vitest";
import { BRIGHTNESS_MAX, BRIGHTNESS_MIN } from "../meta/types";
import { BRIGHTNESS, gradeFor } from "./brightness";

describe("thanh Độ sáng", () => {
  it("100% giữ đúng mức chỉnh màu mặc định của game", () => {
    const g = gradeFor(1);
    expect(g.exposure).toBe(BRIGHTNESS.exposure);
    expect(g.shadows).toBe(BRIGHTNESS.shadowsLift);
    expect(g.midtones).toBe(BRIGHTNESS.midtonesLift);
    expect(g.clear).toBe(BRIGHTNESS.clear);
  });

  it("kéo càng cao càng sáng, vùng tối không vượt giới hạn của đường cong màu", () => {
    const lo = gradeFor(BRIGHTNESS_MIN);
    const mid = gradeFor(1);
    const hi = gradeFor(BRIGHTNESS_MAX);
    expect(lo.exposure).toBeLessThan(mid.exposure);
    expect(mid.exposure).toBeLessThan(hi.exposure);
    expect(lo.shadows).toBeLessThan(mid.shadows);
    expect(hi.shadows).toBeLessThanOrEqual(100);
    expect(hi.midtones).toBeLessThanOrEqual(100);
    expect(lo.clear).toBeLessThan(hi.clear);
  });

  it("giá trị hỏng thì coi như 100%", () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(gradeFor(bad)).toEqual(gradeFor(1));
  });
});
