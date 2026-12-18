import { describe, expect, it } from "vitest";
import { SIGIL_NODES, SIGILS, sigilLevelCost } from "../../../data/sigils";
import { CAPSTONES, blockers, engravePlan, shardSpent, shardToFinish } from "./plan";

const TOTAL = SIGIL_NODES.reduce((a, n) => {
  let s = 0;
  for (let l = 1; l <= n.maxLevel; l++) s += sigilLevelCost(n, l);
  return a + s;
}, 0);

describe("kế hoạch khắc Nguyệt Ấn", () => {
  it("nét đầu tiên luôn là ấn gốc vì các nhánh còn khóa", () => {
    const plan = engravePlan({}, 1000, 1);
    expect(plan[0]?.id).toBe("core");
  });

  it("không vượt số mảnh và chỉ khắc nét đã mở", () => {
    const budget = 137;
    const plan = engravePlan({}, budget);
    const cost = plan.reduce((a, s) => a + s.cost, 0);
    expect(cost).toBeLessThanOrEqual(budget);
    const lv: Record<string, number> = {};
    for (const s of plan) {
      const n = SIGILS[s.id]!;
      expect(n.requires.every((r) => (lv[r] ?? 0) >= 1)).toBe(true);
      lv[s.id] = (lv[s.id] ?? 0) + 1;
      expect(s.level).toBe(lv[s.id]);
      expect(s.cost).toBe(sigilLevelCost(n, s.level));
    }
  });

  it("đủ mảnh thì khắc trọn cả cây và tổng khớp", () => {
    const plan = engravePlan({}, Infinity);
    expect(plan.length).toBe(SIGIL_NODES.reduce((a, n) => a + n.maxLevel, 0));
    expect(plan.reduce((a, s) => a + s.cost, 0)).toBe(TOTAL);
  });

  it("đã dùng cộng còn cần bằng tổng cây", () => {
    const lv = { core: 3, atk1: 2, def1: 8 };
    expect(shardSpent(lv) + shardToFinish(lv)).toBe(TOTAL);
    expect(shardToFinish({})).toBe(TOTAL);
  });

  it("ấn đỉnh là nét cuối mỗi nhánh và đếm đúng nét khóa trước", () => {
    expect(CAPSTONES.map((n) => n.id).sort()).toEqual(["atk4", "def3", "rec3", "spc3", "vit3"]);
    expect(blockers({}, SIGILS.atk4!).map((n) => n.id).sort()).toEqual(["atk1", "atk2", "atk3", "core"]);
    expect(blockers({ core: 1, atk1: 1, atk2: 1 }, SIGILS.atk4!).map((n) => n.id)).toEqual(["atk3"]);
  });
});
