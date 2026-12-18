import { describe, expect, it } from "vitest";
import { heroBaseStats, statTotals } from "./heroBase";
import { HEROES } from "./heroes";
import { STAT_CAPS, STAT_KEYS, sheetToBonus } from "./metaStats";
import { REWARD_TUNING } from "./rewards";

describe("heroBase", () => {
  it("gốc khớp chỉ số hero và luật hồi máu sau phòng", () => {
    const b = heroBaseStats();
    expect(b.hp).toBe(HEROES.daLiem.maxHp);
    expect(b.critPct).toBeCloseTo(HEROES.daLiem.critChance * 100);
    expect(b.critDmgPct).toBeCloseTo(HEROES.daLiem.critMultiplier * 100);
    expect(b.roomHealPct).toBeCloseTo(REWARD_TUNING.healOnRoomClearPct * 100);
    expect(b.dmgPct).toBe(100);
    expect(b.drPct).toBe(0);
  });

  it("tổng = gốc + trang bị + Nguyệt Ấn, đủ mọi chỉ số theo thứ tự", () => {
    const rows = statTotals({ hp: 150, dmgPct: 10 }, { hp: 17, dmgPct: 5.5 });
    expect(rows.map((r) => r.key)).toEqual(STAT_KEYS);
    const hp = rows.find((r) => r.key === "hp")!;
    expect(hp).toMatchObject({ base: HEROES.daLiem.maxHp, gear: 150, sigil: 17, bonus: 167, capped: false });
    expect(hp.total).toBe(HEROES.daLiem.maxHp + 167);
    expect(rows.find((r) => r.key === "dmgPct")!.total).toBeCloseTo(115.5);
  });

  it("phần cộng thêm áp trần giống lúc vào trận", () => {
    const cap = STAT_CAPS.critPct!;
    const rows = statTotals({ critPct: cap }, { critPct: 15 });
    const crit = rows.find((r) => r.key === "critPct")!;
    expect(crit.capped).toBe(true);
    expect(crit.bonus).toBe(cap);
    expect(crit.bonus / 100).toBeCloseTo(sheetToBonus({ critPct: cap + 15 }).critChanceAdd);
  });
});
