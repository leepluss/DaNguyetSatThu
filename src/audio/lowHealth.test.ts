import { describe, expect, it } from "vitest";
import { HEART_PERIOD, LOW_HP_FRAC, LowHealthAudio } from "./lowHealth";

function rig() {
  const beats: number[] = [];
  const muffles: number[] = [];
  const a = new LowHealthAudio({ beat: (v) => beats.push(v), muffle: (m) => muffles.push(m) });
  const run = (secs: number, frac: number | null, running = true): void => {
    for (let i = 0; i < Math.round(secs * 60); i++) a.update(1 / 60, frac, running);
  };
  return { a, beats, muffles, run };
}

describe("âm thanh máu thấp", () => {
  it("trên ngưỡng thì im, không đụng bộ lọc nhạc", () => {
    const { beats, muffles, run } = rig();
    run(3, LOW_HP_FRAC + 0.01);
    expect(beats).toEqual([]);
    expect(muffles).toEqual([]);
  });

  it("dưới ngưỡng: hai nhịp mỗi chu kỳ, nhịp sau nhỏ hơn, nhạc ù", () => {
    const { beats, muffles, run } = rig();
    run(HEART_PERIOD * 3 - 0.05, 0.2);
    expect(beats).toHaveLength(6);
    expect(beats[1]!).toBeLessThan(beats[0]!);
    expect(muffles[0]!).toBeGreaterThan(0);
  });

  it("càng ít máu tim càng to, nhạc càng ù", () => {
    const hi = rig();
    hi.run(HEART_PERIOD, LOW_HP_FRAC);
    const lo = rig();
    lo.run(HEART_PERIOD, 0.02);
    expect(lo.beats[0]!).toBeGreaterThan(hi.beats[0]!);
    expect(lo.muffles[0]!).toBeGreaterThan(hi.muffles[0]!);
  });

  it("hồi máu lên trên ngưỡng, gục ngã hay tạm dừng: tắt tim và trả nhạc", () => {
    for (const [frac, running] of [[0.6, true], [0, true], [0.1, false]] as const) {
      const { a, beats, muffles, run } = rig();
      run(1, 0.1);
      const n = beats.length;
      run(2, frac, running);
      expect(a.active).toBe(false);
      expect(beats).toHaveLength(n);
      expect(muffles[muffles.length - 1]).toBe(0);
    }
  });

  it("khung rất dài (tab vừa hiện lại) không phát dồn nhịp đã lỡ", () => {
    const { a, beats } = rig();
    a.update(1 / 60, 0.1, true);
    a.update(5, 0.1, true);
    expect(beats).toHaveLength(0);
    a.update(0.12 * HEART_PERIOD + 0.001, 0.1, true);
    expect(beats).toHaveLength(1);
  });
});
