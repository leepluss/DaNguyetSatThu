import { describe, expect, it } from "vitest";
import { SimEventBus } from "../sim/core/events";
import type { HitEvent, SimEvent } from "../sim/core/events";
import { addEnemy, addPlayer, makeWorld } from "../sim/testkit";
import { KILL_MOMENTS, KillCam, bindKillMoments } from "./killCam";
import type { KillMoment } from "./killCam";

function kill(sourceId: number, targetId: number): HitEvent {
  return {
    type: "hit", tick: 0, sourceId, targetId, damage: 50, crit: false, x: 0, z: 0, dirX: 0, dirZ: 0,
    moveId: "atk4", weight: 2, backstab: false, marked: false, armored: false, killed: true,
  };
}

describe("KillCam: đường cong thời gian và camera", () => {
  it("không có khoảnh khắc thì tốc độ thường, camera thường", () => {
    const k = new KillCam();
    expect(k.timeScale).toBe(1);
    expect(k.zoom).toBe(0);
  });

  it("chậm nhất trong lúc giữ, trả dần về 1 rồi hết hẳn", () => {
    const k = new KillCam();
    const d = KILL_MOMENTS.room;
    k.trigger("room");
    expect(k.timeScale).toBeCloseTo(d.slow, 6);
    k.update(d.hold * 0.5);
    expect(k.timeScale).toBeCloseTo(d.slow, 6);
    expect(k.zoom).toBeCloseTo(d.zoom, 6);
    k.update(d.hold * 0.5 + d.ease * 0.5);
    expect(k.timeScale).toBeGreaterThan(d.slow);
    expect(k.timeScale).toBeLessThan(1);
    k.update(d.ease);
    expect(k.active).toBeNull();
    expect(k.timeScale).toBe(1);
    expect(k.zoom).toBe(0);
  });

  it("khoảnh khắc yếu hơn không cắt ngang khoảnh khắc mạnh đang diễn", () => {
    const k = new KillCam();
    expect(k.trigger("boss")).toBe(true);
    k.update(0.05);
    expect(k.trigger("room")).toBe(false);
    expect(k.active).toBe("boss");
    expect(k.trigger("boss")).toBe(true);
  });

  it("boss chậm hơn và lâu hơn dọn phòng, dọn phòng hơn tinh anh", () => {
    const { elite, room, boss } = KILL_MOMENTS;
    expect(boss.slow).toBeLessThan(room.slow);
    expect(room.slow).toBeLessThan(elite.slow);
    expect(boss.hold + boss.ease).toBeGreaterThan(room.hold + room.ease);
    expect(room.hold + room.ease).toBeGreaterThan(elite.hold + elite.ease);
  });
});

describe("bindKillMoments: nhận ra khoảnh khắc từ sự kiện sim", () => {
  function setup() {
    const w = makeWorld();
    const p = addPlayer(w);
    const bus = new SimEventBus();
    const got: KillMoment[] = [];
    let clock = 10;
    const off = bindKillMoments(bus, (id) => w.getEntity(id), (k) => got.push(k), () => clock);
    const send = (...ev: SimEvent[]): void => bus.dispatch(ev);
    const wait = (s: number): void => {
      clock += s;
    };
    return { w, p, bus, got, send, wait, off };
  }

  it("hạ tinh anh, hạ boss (kể cả khi quái đã rời thế giới)", () => {
    const { w, p, got, send } = setup();
    const elite = addEnemy(w, "elite", 2, 0);
    const boss = addEnemy(w, "boss", 5, 0);
    send(...w.drainEvents());
    send(kill(p.id, elite.id), { type: "despawn", tick: 0, id: elite.id, reason: "killed" });
    send(kill(p.id, boss.id));
    expect(got).toEqual(["elite", "boss"]);
  });

  it("quái thường gục thì thôi, nhưng là con cuối (phòng sạch ngay sau đó) thì là khoảnh khắc dọn phòng", () => {
    const { w, p, got, send, wait } = setup();
    const e = addEnemy(w, "dummy", 2, 0);
    send(...w.drainEvents());
    send(kill(p.id, e.id));
    expect(got).toEqual([]);
    wait(0.05);
    send({ type: "roomClear", tick: 0, index: 0, kind: "normal" } as SimEvent);
    expect(got).toEqual(["room"]);
  });

  it("phòng sạch mà không có cú giết nào vừa xảy ra thì không làm chậm", () => {
    const { w, p, got, send, wait } = setup();
    const e = addEnemy(w, "dummy", 2, 0);
    send(...w.drainEvents());
    send(kill(p.id, e.id));
    wait(3);
    send({ type: "arenaClear", tick: 0 });
    expect(got).toEqual([]);
  });

  it("người chơi gục không phải khoảnh khắc kết liễu", () => {
    const { w, p, got, send, wait } = setup();
    const e = addEnemy(w, "elite", 2, 0);
    send(...w.drainEvents());
    send(kill(e.id, p.id));
    wait(0.05);
    send({ type: "arenaClear", tick: 0 });
    expect(got).toEqual([]);
  });
});
