import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HAPTIC, haptic, resetHaptics, setHapticsEnabled } from "../input/haptics";
import { SimEventBus } from "../sim/core/events";
import type { HitEvent, SimEvent } from "../sim/core/events";
import { addEnemy, addPlayer, makeWorld } from "../sim/testkit";
import { HAPTIC_PATTERNS, bindCombatHaptics, enemyRank } from "./combatHaptics";

let vibrate: ReturnType<typeof vi.fn>;
let clock = 0;

beforeEach(() => {
  resetHaptics();
  vibrate = vi.fn(() => true);
  vi.stubGlobal("navigator", { vibrate });
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function hit(over: Partial<HitEvent>): HitEvent {
  return {
    type: "hit", tick: 0, sourceId: 0, targetId: 0, damage: 10, crit: false, x: 0, z: 0, dirX: 0, dirZ: 0,
    moveId: "atk1", weight: 0, backstab: false, marked: false, armored: false, killed: false, ...over,
  };
}

function setup() {
  const w = makeWorld();
  const p = addPlayer(w);
  w.drainEvents();
  const bus = new SimEventBus();
  const off = bindCombatHaptics(bus, w, () => 0);
  const send = (...events: SimEvent[]): void => {
    bus.dispatch(events);
    clock += 1000;
  };
  return { w, p, bus, off, send };
}

describe("haptic: chống rung dồn", () => {
  it("đang rung thì nhịp cùng mức bị bỏ, nhịp mạnh hơn cắt ngang được", () => {
    expect(haptic(20, HAPTIC.dealHeavy, 0)).toBe(true);
    expect(haptic(20, HAPTIC.dealHeavy, 30)).toBe(false);
    expect(haptic(60, HAPTIC.big, 40)).toBe(true);
    expect(haptic(8, HAPTIC.tap, 40 + 60 + 80)).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(3);
  });

  it("tắt trong cài đặt thì không rung, và dừng nhịp đang chạy", () => {
    setHapticsEnabled(false);
    expect(vibrate).toHaveBeenCalledWith(0);
    expect(haptic(20, HAPTIC.killBoss, 0)).toBe(false);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("máy không có API rung thì im lặng", () => {
    vi.stubGlobal("navigator", {});
    expect(haptic(20, HAPTIC.big, 0)).toBe(false);
  });
});

describe("rung theo trận đấu", () => {
  it("bị trúng đòn: nhẹ thì nhịp ngắn, nặng thì nhịp dài; đòn 0 sát thương không rung", () => {
    const { p, send } = setup();
    send(hit({ targetId: p.id, weight: 0 }));
    send(hit({ targetId: p.id, weight: 2 }));
    send(hit({ targetId: p.id, damage: 0 }));
    expect(vibrate.mock.calls.map((c) => c[0])).toEqual([HAPTIC_PATTERNS.hurt, HAPTIC_PATTERNS.hurtHeavy]);
  });

  it("mình đánh đòn nặng thì rung rất nhẹ, đòn thường thì không", () => {
    const { w, p, send } = setup();
    const e = addEnemy(w, "dummy", 2, 0);
    send(hit({ sourceId: p.id, targetId: e.id, weight: 0 }));
    send(hit({ sourceId: p.id, targetId: e.id, weight: 2 }));
    expect(vibrate.mock.calls.map((c) => c[0])).toEqual([HAPTIC_PATTERNS.dealHeavy]);
  });

  it("kết liễu tinh anh, hạ boss: nhịp riêng, kể cả khi quái đã rời thế giới", () => {
    const { w, p, send } = setup();
    const elite = addEnemy(w, "elite", 2, 0);
    const boss = addEnemy(w, "boss", -3, 0);
    send(...w.drainEvents());
    expect(enemyRank(elite)).toBe("elite");
    expect(enemyRank(boss)).toBe("boss");
    send(hit({ sourceId: p.id, targetId: elite.id, killed: true }), { type: "despawn", tick: 0, id: elite.id, reason: "killed" });
    send(hit({ sourceId: p.id, targetId: boss.id, killed: true }));
    expect(vibrate.mock.calls.map((c) => c[0])).toEqual([HAPTIC_PATTERNS.killElite, [...HAPTIC_PATTERNS.killBoss]]);
  });

  it("đồng đội đánh hay bị đánh thì máy mình không rung", () => {
    const { w, send } = setup();
    const mate = w.spawnPlayer(1, "daLiem", 3, 0);
    const e = addEnemy(w, "boss", 2, 0);
    send(...w.drainEvents());
    send(hit({ targetId: mate.id, weight: 2 }));
    send(hit({ sourceId: mate.id, targetId: e.id, killed: true }));
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("bật chiêu cuối thì rung, gỡ nghe thì thôi", () => {
    const { p, send, off } = setup();
    send({ type: "eclipse", tick: 0, id: p.id, active: true });
    off();
    send({ type: "eclipse", tick: 0, id: p.id, active: true });
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});
