import { describe, expect, it } from "vitest";
import { edgePoint, incomingEta } from "./damageDir";

describe("mũi tên hướng đòn: điểm trên mép màn", () => {
  it("tia sang phải, lên trên, chéo chạm đúng mép (trừ lề)", () => {
    expect(edgePoint(400, 300, 1, 0, 800, 600, 30)).toEqual({ x: 770, y: 300 });
    expect(edgePoint(400, 300, 0, -1, 800, 600, 30)).toEqual({ x: 400, y: 30 });
    const d = edgePoint(400, 300, Math.SQRT1_2, Math.SQRT1_2, 800, 600, 30);
    expect(d.y).toBeCloseTo(570, 6);
    expect(d.x).toBeCloseTo(670, 6);
  });

  it("người chơi đứng sát mép (hay ngoài khung): mũi tên vẫn nằm trong khung", () => {
    const p = edgePoint(-50, 900, -1, 0, 800, 600, 30);
    expect(p.x).toBe(30);
    expect(p.y).toBe(570);
  });
});

describe("đạn đang lao tới", () => {
  it("bay thẳng vào người: báo số giây tới mép thân", () => {
    expect(incomingEta(0, 0, 0.5, 10, 0, -12, 0, 0.3, 0.6, 0.9)).toBeCloseTo((10 - 0.8) / 12, 6);
  });

  it("đạn bay ra xa, bay lệch, hoặc còn quá lâu mới tới thì không báo", () => {
    expect(incomingEta(0, 0, 0.5, 10, 0, 12, 0, 0.3, 0.6, 0.9)).toBe(-1);
    expect(incomingEta(0, 0, 0.5, 10, 3, -12, 0, 0.3, 0.6, 0.9)).toBe(-1);
    expect(incomingEta(0, 0, 0.5, 30, 0, -12, 0, 0.3, 0.6, 0.9)).toBe(-1);
    expect(incomingEta(0, 0, 0.5, 10, 0, -0.5, 0, 0.3, 0.6, 0.9)).toBe(-1);
  });
});
