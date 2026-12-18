import { describe, expect, it } from "vitest";
import { AIM_GUIDE, arrowLengthFor, slashDir, turnAngle, yawForDir, type AimGuideInput } from "./aimGuide";

function localXToWorld(yaw: number): { x: number; z: number } {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

describe("chỉ báo ngắm", () => {
  it("góc quay đưa mũi tên (trục +X của mặt phẳng) đúng về hướng cần chỉ", () => {
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0.6, -0.8]] as const) {
      const w = localXToWorld(yawForDir(dx, dz));
      expect(w.x).toBeCloseTo(dx, 9);
      expect(w.z).toBeCloseTo(dz, 9);
    }
  });

  it("xoay theo đường ngắn nhất, kể cả khi vượt qua ±180°", () => {
    expect(turnAngle(3, -3, 1)).toBeCloseTo(-3 + Math.PI * 2, 9);
    expect(turnAngle(3, -3, 0.5)).toBeGreaterThan(3);
    expect(turnAngle(-3, 3, 0.5)).toBeLessThan(-3);
    expect(turnAngle(0.2, 0.6, 0.5)).toBeCloseTo(0.4, 9);
  });

  it("có mục tiêu thì chỉ vào mục tiêu, không thì theo hướng chuột", () => {
    const input: AimGuideInput = { arrow: true, dirX: 1, dirZ: 0, targetId: 4 };
    const out = { x: 0, z: 0 };
    slashDir(1, 1, input, { id: 4, x: 1, z: 4, radius: 0.5 }, out);
    expect(out).toEqual({ x: 0, z: 1 });
    slashDir(1, 1, input, null, out);
    expect(out).toEqual({ x: 1, z: 0 });
  });

  it("khóa mục tiêu thì mũi tên dừng ở mép dấu khóa, không đâm xuyên quái", () => {
    expect(arrowLengthFor(0, 0, null)).toBe(AIM_GUIDE.arrowLength);
    const far = { id: 1, x: 10, z: 0, radius: 0.5 };
    expect(arrowLengthFor(0, 0, far)).toBe(AIM_GUIDE.arrowLength);
    const mid = { id: 1, x: 2.5, z: 0, radius: 0.5 };
    const len = arrowLengthFor(0, 0, mid);
    expect(AIM_GUIDE.arrowFrom + len).toBeCloseTo(2.5 - 0.5 - AIM_GUIDE.reticlePad, 9);
    expect(arrowLengthFor(0, 0, { id: 1, x: 0.8, z: 0, radius: 0.5 })).toBe(AIM_GUIDE.minLength);
  });

  it("mục tiêu trùng chỗ đứng thì giữ hướng chuột, không ra NaN", () => {
    const out = { x: 0, z: 0 };
    slashDir(2, 2, { arrow: true, dirX: 0, dirZ: -2, targetId: 1 }, { id: 1, x: 2, z: 2.01, radius: 0.4 }, out);
    expect(out.x).toBeCloseTo(0, 9);
    expect(out.z).toBeCloseTo(-1, 9);
  });
});
