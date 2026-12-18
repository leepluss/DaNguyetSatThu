import { describe, expect, it } from "vitest";
import { CHAPTERS } from "../data/chapters";
import { DEPTH_MAX, depthFirstClearCrystal, depthScale, finalStageId } from "../data/depth";
import { emptyRunStats } from "../sim/run/runState";
import { createMeta, memoryStorage } from "./index";
import { newSave } from "./save";
import type { MetaApi, SaveData } from "./types";

const SEED = 777;
const WIN = { ...emptyRunStats(), kills: 80, roomsCleared: 10, ticks: 20000 };
const ALL3 = [true, true, true];

function clearAll(d: SaveData): void {
  for (const ch of CHAPTERS) for (const id of ch.stages) d.stages[id] = { stars: [true, true, true], clears: 1, bestTicks: 20000 };
}

async function metaWith(edit: (d: SaveData) => void): Promise<MetaApi> {
  const d = newSave(SEED);
  edit(d);
  return createMeta(memoryStorage(JSON.stringify(d)), { seed: SEED, saveDelayMs: 5 });
}

describe("Độ sâu Vực", () => {
  it("chưa phá đảo thì chưa mở", async () => {
    const m = await metaWith((d) => {
      d.stages["1-1"] = { stars: [true, false, false], clears: 1, bestTicks: 20000 };
    });
    expect(m.depthOpen()).toBe(false);
    expect(m.depthUnlocked("1-1")).toBe(0);
  });

  it("phá đảo xong thì mở Vực 1, qua Vực N mở Vực N+1 và có thưởng lần đầu", async () => {
    const m = await metaWith(clearAll);
    expect(m.depthOpen()).toBe(true);
    expect(m.depthUnlocked("1-1")).toBe(1);
    const crystalBefore = m.data.crystal;
    const loot = m.applyRunResult("1-1", true, ALL3, WIN, 1);
    expect(loot.depth).toBe(1);
    expect(loot.depthFirst).toBe(true);
    expect(loot.crystal).toBeGreaterThanOrEqual(depthFirstClearCrystal(1));
    expect(m.data.crystal).toBeGreaterThan(crystalBefore);
    expect(m.depthCleared("1-1")).toBe(1);
    expect(m.depthUnlocked("1-1")).toBe(2);
    const again = m.applyRunResult("1-1", true, ALL3, WIN, 1);
    expect(again.depthFirst).toBe(false);
  });

  it("không cho chơi vượt bậc chưa mở, thua không mở bậc mới", async () => {
    const m = await metaWith(clearAll);
    const loot = m.applyRunResult("1-2", true, ALL3, WIN, 9);
    expect(loot.depth).toBe(1);
    const lose = m.applyRunResult("1-2", false, [false, false, false], WIN, 2);
    expect(lose.depthFirst).toBe(false);
    expect(m.depthCleared("1-2")).toBe(1);
  });

  it("độ sâu còn sau khi xuất và nhập mã lưu", async () => {
    const a = await metaWith(clearAll);
    a.applyRunResult(finalStageId(), true, ALL3, WIN, 1);
    const code = await a.exportString();
    const b = await createMeta(memoryStorage(), { seed: SEED, saveDelayMs: 5 });
    expect(await b.importString(code)).toEqual({ ok: true });
    expect(b.depthCleared(finalStageId())).toBe(1);
  });

  it("hệ số tăng dần theo bậc, có trần", () => {
    const a = depthScale(1);
    const b = depthScale(DEPTH_MAX);
    expect(depthScale(0)).toEqual({ hp: 1, damage: 1, speed: 1, heal: 1 });
    expect(b.hp).toBeGreaterThan(a.hp);
    expect(b.damage).toBeGreaterThan(a.damage);
    expect(b.speed).toBeLessThanOrEqual(1.2);
    expect(b.heal).toBeGreaterThanOrEqual(0.4);
  });
});
