import { describe, expect, it } from "vitest";
import { CAMERA_MOTION, resolveCameraMotion } from "./cameraMotion";

describe("mức chuyển động camera", () => {
  it("tự động theo chế độ giảm chuyển động của máy", () => {
    expect(resolveCameraMotion("auto", false)).toBe("full");
    expect(resolveCameraMotion("auto", true)).toBe("off");
  });

  it("chọn tay thì giữ đúng mức đã chọn, bất kể cài đặt của máy", () => {
    for (const level of ["full", "reduced", "off"] as const) {
      expect(resolveCameraMotion(level, false)).toBe(level);
      expect(resolveCameraMotion(level, true)).toBe(level);
    }
  });

  it("mức giảm nằm giữa đầy đủ và tắt ở mọi kênh", () => {
    for (const k of ["shake", "kick", "zoom", "lead"] as const) {
      expect(CAMERA_MOTION.full[k]).toBe(1);
      expect(CAMERA_MOTION.off[k]).toBe(0);
      expect(CAMERA_MOTION.reduced[k]).toBeGreaterThan(0);
      expect(CAMERA_MOTION.reduced[k]).toBeLessThan(1);
    }
  });
});
