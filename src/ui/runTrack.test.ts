import { describe, expect, it } from "vitest";
import { STAGES } from "../data/stages";
import type { RoomKind } from "../data/stages";
import { SIM_HZ } from "../sim/core/constants";
import { pastGoal, railProgress, roomNodes, timeGoalSec } from "./runTrack";

const KINDS: RoomKind[] = ["normal", "normal", "elite", "normal", "boss"];

describe("roomNodes", () => {
  it("đánh số từ 1 và giữ loại phòng", () => {
    const v = roomNodes(KINDS, 0, "fighting");
    expect(v.map((x) => x.n)).toEqual([1, 2, 3, 4, 5]);
    expect(v.map((x) => x.kind)).toEqual(KINDS);
  });

  it("phòng trước là đã qua, phòng hiện tại chưa qua khi còn đánh", () => {
    const v = roomNodes(KINDS, 2, "fighting");
    expect(v.map((x) => x.done)).toEqual([true, true, false, false, false]);
    expect(v.map((x) => x.now)).toEqual([false, false, true, false, false]);
  });

  it("phòng hiện tại tính là đã qua khi chọn thưởng, mở cửa hoặc thắng", () => {
    for (const phase of ["reward", "door", "victory"] as const) expect(roomNodes(KINDS, 2, phase)[2]!.done).toBe(true);
    expect(roomNodes(KINDS, 2, "defeat")[2]!.done).toBe(false);
  });
});

describe("timeGoalSec", () => {
  it("lấy mốc giờ của trăng thời gian", () => {
    expect(timeGoalSec([{ kind: "clear" }, { kind: "time", seconds: 480 }])).toBe(480);
    expect(timeGoalSec([{ kind: "clear" }])).toBe(0);
    expect(timeGoalSec(undefined)).toBe(0);
  });

  it("mọi ải đều có mốc giờ", () => {
    for (const s of Object.values(STAGES)) expect(timeGoalSec(s.stars)).toBeGreaterThan(0);
  });
});

describe("pastGoal", () => {
  it("khớp điều kiện trăng: đúng mốc vẫn còn kịp", () => {
    expect(pastGoal(480 * SIM_HZ, 480)).toBe(false);
    expect(pastGoal(480 * SIM_HZ + 1, 480)).toBe(true);
    expect(pastGoal(999999, 0)).toBe(false);
  });
});

describe("railProgress", () => {
  it("chạy từ 0 ở phòng đầu tới 1 ở phòng cuối", () => {
    expect(railProgress(10, 0)).toBe(0);
    expect(railProgress(10, 9)).toBe(1);
    expect(railProgress(5, 2)).toBeCloseTo(0.5);
    expect(railProgress(1, 0)).toBe(0);
    expect(railProgress(10, 20)).toBe(1);
  });
});
