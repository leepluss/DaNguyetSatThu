import { describe, expect, it } from "vitest";
import { QUALITY_PRESETS, hardwareScalingFor, parseQuality, renderPixelRatio } from "./quality";

describe("mức chất lượng", () => {
  it("low vẽ ở 0,7 lần mật độ điểm ảnh, có chặn hai đầu", () => {
    expect(renderPixelRatio("low", 2)).toBeCloseTo(1.4);
    expect(renderPixelRatio("low", 3)).toBe(1.5);
    expect(renderPixelRatio("low", 1)).toBe(0.75);
  });

  it("mid theo mật độ của máy, trần 2", () => {
    expect(renderPixelRatio("mid", 1)).toBe(1);
    expect(renderPixelRatio("mid", 3)).toBe(2);
  });

  it("high trần 2,5 và không thấp hơn 1", () => {
    expect(renderPixelRatio("high", 3)).toBe(2.5);
    expect(renderPixelRatio("high", 0.5)).toBe(1);
  });

  it("devicePixelRatio hỏng thì coi là 1", () => {
    expect(renderPixelRatio("mid", 0)).toBe(1);
    expect(renderPixelRatio("mid", Number.NaN)).toBe(1);
  });

  it("hạ thêm độ phân giải theo scale, không dưới 0,6 (trừ khi mức vốn đã thấp hơn)", () => {
    expect(renderPixelRatio("mid", 2, 0.85)).toBeCloseTo(1.7);
    expect(renderPixelRatio("low", 1, 0.85)).toBeCloseTo(0.6375);
    expect(renderPixelRatio("low", 1, 0.5)).toBe(0.6);
    expect(renderPixelRatio("mid", 2, 1)).toBe(2);
    expect(renderPixelRatio("mid", 2, 0)).toBe(2);
    expect(hardwareScalingFor("mid", 2, 0.85)).toBeCloseTo(1 / 1.7);
  });

  it("điện thoại có trần thấp hơn để đỡ tải GPU", () => {
    expect(renderPixelRatio("mid", 2.625, 1, true)).toBe(1.5);
    expect(renderPixelRatio("low", 2.625, 1, true)).toBe(1.15);
    expect(renderPixelRatio("high", 3, 1, true)).toBe(2);
    expect(renderPixelRatio("mid", 1, 1, true)).toBe(1);
    expect(renderPixelRatio("mid", 2.625, 0.85, true)).toBeCloseTo(1.275);
    expect(hardwareScalingFor("mid", 3, 1, true)).toBeCloseTo(1 / 1.5);
    expect(renderPixelRatio("mid", 2.625)).toBe(2);
  });

  it("mức co giãn là nghịch đảo", () => {
    expect(hardwareScalingFor("mid", 2)).toBeCloseTo(0.5);
  });

  it("bóng theo mức, đọc chuỗi", () => {
    expect(QUALITY_PRESETS.low.shadow).toBe("off");
    expect(QUALITY_PRESETS.mid.shadow).toBe("disc");
    expect(QUALITY_PRESETS.high.shadow).toBe("high");
    expect(parseQuality("high")).toBe("high");
    expect(parseQuality("ultra")).toBeNull();
  });
});
