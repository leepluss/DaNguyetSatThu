import { describe, expect, it } from "vitest";
import { CODEX_ENEMIES, CODEX_TUNING } from "../../data/codex";
import { enemyAppearances, huntLevel } from "./codexExtra";

describe("Codex: nơi xuất hiện và danh hiệu săn", () => {
  it("mỗi loài trong Codex đều xuất hiện ở ít nhất một ải", () => {
    for (const e of CODEX_ENEMIES) expect(enemyAppearances(e.id).length, e.id).toBeGreaterThan(0);
  });

  it("trùm chỉ ở phòng trùm, tinh anh ở phòng tinh anh đầu tiên", () => {
    expect(enemyAppearances("boss")).toEqual([{ stage: "1-1", room: 10, role: "boss" }, { stage: "1-2", room: 10, role: "boss" }, { stage: "1-3", room: 10, role: "boss" }]);
    expect(enemyAppearances("elite2").every((a) => a.role === "elite" && a.room === 5)).toBe(true);
    expect(enemyAppearances("charger")[0]).toEqual({ stage: "1-1", room: 3, role: "pool" });
  });

  it("danh hiệu săn tăng theo mốc và mốc 2 của quái thường trùng mốc mở mẹo", () => {
    expect(huntLevel("normal", 0)).toEqual({ lv: 0, next: 1, prev: 0 });
    expect(huntLevel("normal", CODEX_TUNING.tipKills)).toEqual({ lv: 2, next: 100, prev: CODEX_TUNING.tipKills });
    expect(huntLevel("elite", 6)).toEqual({ lv: 2, next: 10, prev: 3 });
    expect(huntLevel("boss", 999)).toEqual({ lv: 5, next: null, prev: 20 });
  });
});
