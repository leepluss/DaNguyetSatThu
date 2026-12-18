import { describe, expect, it } from "vitest";
import type { Entity, PlayerEntity } from "../sim/core/entity";
import { SimEventBus, type HitEvent } from "../sim/core/events";
import { bindCameraKicks, CAMERA_KICK } from "./cameraKick";

const ME = { id: 1, kind: "player", playerId: 0, x: 0, z: 0 } as unknown as PlayerEntity;
const OTHER = { id: 2, kind: "player", playerId: 1, x: 5, z: 5 } as unknown as PlayerEntity;
const MY_SHOT = { id: 9, kind: "projectile", ownerId: 1, x: 2, z: 0 } as unknown as Entity;
const ENTITIES = new Map<number, Entity>([[1, ME], [2, OTHER], [9, MY_SHOT]]);

function hit(o: Partial<HitEvent> = {}): HitEvent {
  return {
    type: "hit", tick: 0, sourceId: 1, targetId: 5, damage: 10, crit: false, x: 0, z: 1, dirX: 0, dirZ: 1,
    moveId: "atk4", weight: 2, backstab: false, marked: false, armored: false, killed: false, ...o,
  };
}

function setup(): { bus: SimEventBus; kicks: [number, number, number][]; off: () => void } {
  const bus = new SimEventBus();
  const kicks: [number, number, number][] = [];
  const off = bindCameraKicks(
    bus,
    { getEntity: (id) => ENTITIES.get(id), getPlayerEntity: (pid) => (pid === 0 ? ME : pid === 1 ? OTHER : undefined) },
    () => 0,
    (x, z, peak) => kicks.push([x, z, peak]),
  );
  return { bus, kicks, off };
}

describe("bindCameraKicks", () => {
  it("đòn nặng của mình: giật theo hướng chém, chí mạng mạnh hơn", () => {
    const { bus, kicks } = setup();
    bus.dispatch([hit({ dirX: 0.6, dirZ: 0.8 })]);
    bus.dispatch([hit({ crit: true })]);
    expect(kicks[0]).toEqual([0.6, 0.8, CAMERA_KICK.deal[2]]);
    expect(kicks[1]![2]).toBeCloseTo(CAMERA_KICK.deal[2] * CAMERA_KICK.critMul);
  });

  it("đòn nhẹ không giật, đòn vừa giật ít", () => {
    const { bus, kicks } = setup();
    bus.dispatch([hit({ weight: 0 })]);
    expect(kicks).toHaveLength(0);
    bus.dispatch([hit({ weight: 1 })]);
    expect(kicks).toEqual([[0, 1, CAMERA_KICK.deal[1]]]);
  });

  it("giáp đỡ đòn (hướng 0): lấy hướng từ mình tới điểm trúng", () => {
    const { bus, kicks } = setup();
    bus.dispatch([hit({ dirX: 0, dirZ: 0, x: 3, z: 4, armored: true, weight: 1 })]);
    expect(kicks).toEqual([[3, 4, CAMERA_KICK.deal[1]]]);
  });

  it("đạn của mình cũng tính, đòn của người khác thì không", () => {
    const { bus, kicks } = setup();
    bus.dispatch([hit({ sourceId: 9, dirX: 1, dirZ: 0 })]);
    bus.dispatch([hit({ sourceId: 2 })]);
    expect(kicks).toEqual([[1, 0, CAMERA_KICK.deal[2]]]);
  });

  it("bị đánh: giật theo hướng bị đẩy; đòn không mất máu thì thôi", () => {
    const { bus, kicks } = setup();
    bus.dispatch([hit({ sourceId: 7, targetId: 1, dirX: -1, dirZ: 0, weight: 1 })]);
    bus.dispatch([hit({ sourceId: 7, targetId: 1, damage: 0 })]);
    expect(kicks).toEqual([[-1, 0, CAMERA_KICK.hurt[1]]]);
  });

  it("hủy nghe thì thôi giật", () => {
    const { bus, kicks, off } = setup();
    off();
    bus.dispatch([hit()]);
    expect(kicks).toHaveLength(0);
  });
});
