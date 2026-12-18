import { describe, expect, it } from "vitest";
import { SimEventBus } from "../sim/core/events";
import { AutoPlayController } from "./autoPlay";

function rig(cleared: string[]): { bus: SimEventBus; auto: AutoPlayController; start(stageId: string): void } {
  const bus = new SimEventBus();
  const auto = new AutoPlayController(bus, (id) => cleared.includes(id));
  const start = (stageId: string): void => bus.dispatch([{ type: "runStart", tick: 0, stageId, roomTotal: 10, traits: [] }]);
  return { bus, auto, start };
}

describe("tự đánh chỉ mở ở ải đã qua", () => {
  it("khóa trước lượt đầu tiên", () => {
    const { auto } = rig(["1-1"]);
    auto.set(true);
    expect(auto.available).toBe(false);
    expect(auto.on).toBe(false);
  });

  it("ải chưa qua không bật được", () => {
    const { auto, start } = rig([]);
    start("1-1");
    auto.set(true);
    expect(auto.available).toBe(false);
    expect(auto.on).toBe(false);
  });

  it("ải đã qua bật, tắt bình thường", () => {
    const { auto, start } = rig(["1-1"]);
    start("1-1");
    auto.set(true);
    expect(auto.on).toBe(true);
    auto.set(false);
    expect(auto.on).toBe(false);
  });

  it("sang ải chưa qua thì tự tắt và báo thay đổi", () => {
    const { auto, start } = rig(["1-1"]);
    start("1-1");
    auto.set(true);
    const seen: boolean[] = [];
    auto.onChange((on) => seen.push(on));
    start("1-2");
    expect(auto.on).toBe(false);
    expect(auto.available).toBe(false);
    expect(seen).toEqual([false]);
  });

  it("điều kiện được xét lại ở mỗi lượt, qua ải xong lượt sau mở", () => {
    const cleared: string[] = [];
    const bus = new SimEventBus();
    const auto = new AutoPlayController(bus, (id) => cleared.includes(id));
    const start = (stageId: string): void => bus.dispatch([{ type: "runStart", tick: 0, stageId, roomTotal: 10, traits: [] }]);
    start("1-1");
    expect(auto.available).toBe(false);
    cleared.push("1-1");
    start("1-1");
    expect(auto.available).toBe(true);
  });
});
