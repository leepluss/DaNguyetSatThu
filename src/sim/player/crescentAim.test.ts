import { describe, expect, it } from "vitest";
import { MOVES, PROJECTILES } from "../../data/moves";
import { secondsToTicks } from "../core/constants";
import type { ProjectileEntity } from "../core/entity";
import { Button } from "../core/input";
import type { World } from "../core/world";
import { addEnemy, addPlayer, frame, makeWorld, ofType, run } from "../testkit";

function pressQ(w: World, aimX: number, aimZ: number) {
  return run(w, 1, frame({ aimX, aimZ, buttons: Button.Skill1 }));
}

function untilWave(w: World): ProjectileEntity {
  for (let i = 0; i < 60; i++) {
    for (const e of w.entities()) if (e.kind === "projectile" && e.projType === "crescent") return e;
    run(w, 1);
  }
  throw new Error("không thấy sóng Nguyệt Trảm");
}

const deg = (x: number, z: number): number => (Math.atan2(z, x) * 180) / Math.PI;

describe("Nguyệt Trảm: hỗ trợ ngắm", () => {
  it("ngắm hơi lệch vẫn trúng: sóng quay vào tâm quái gần đường bay", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const e = addEnemy(w, "dummy", 6, 1.8 + dummyRadius());
    pressQ(w, 1, 0);
    expect(p.aimTargetId).toBe(e.id);
    const wave = untilWave(w);
    expect(deg(wave.fx, wave.fz)).toBeCloseTo(deg(e.x - p.x, e.z - p.z), 3);
    const hits = ofType(run(w, 40), "hit").filter((h) => h.moveId === "crescent");
    expect(hits.map((h) => h.targetId)).toContain(e.id);
  });

  it("có chuột thì không bẻ sang quái ở rìa ngoài hình nón, dù quái đó gần hơn", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const side = addEnemy(w, "dummy", 2, 2.4);
    const ahead = addEnemy(w, "dummy", 8, 0);
    const ev = pressQ(w, 1, 0);
    const start = ofType(ev, "actionStart")[0]!;
    expect(start.moveId).toBe("crescent");
    expect(p.aimTargetId).toBe(ahead.id);
    expect(start.dirZ).toBeCloseTo(0, 6);
    const hits = ofType(run(w, 60), "hit").filter((h) => h.moveId === "crescent");
    expect(hits.map((h) => h.targetId)).toContain(ahead.id);
    expect(hits.map((h) => h.targetId)).not.toContain(side.id);
  });

  it("ưu tiên quái gần nhất trong hình nón", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    addEnemy(w, "dummy", 8, 1);
    const near = addEnemy(w, "dummy", 4, -1);
    pressQ(w, 1, 0);
    expect(p.aimTargetId).toBe(near.id);
  });

  it("quái đi ngang trong lúc vung tay: lúc sóng bay ra chỉnh lại theo vị trí mới", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const e = addEnemy(w, "dummy", 6, 0);
    pressQ(w, 1, 0);
    e.x = 6;
    e.z = 2;
    const wave = untilWave(w);
    expect(deg(wave.fx, wave.fz)).toBeCloseTo(deg(6 - p.x, 2 - p.z), 3);
  });

  it("mục tiêu đã chạy ra sau lưng thì giữ hướng cũ, không quay ngoắt", () => {
    const w = makeWorld();
    addPlayer(w);
    const e = addEnemy(w, "dummy", 6, 0);
    pressQ(w, 1, 0);
    e.x = -6;
    const wave = untilWave(w);
    expect(wave.fx).toBeCloseTo(1, 6);
    expect(wave.fz).toBeCloseTo(0, 6);
  });

  it("trong nón không có quái thì tự nhắm quái gần nhất ở hướng khác, kể cả khi đang ngắm chuột", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const e = addEnemy(w, "dummy", 0, -5);
    pressQ(w, 1, 0);
    expect(p.aimTargetId).toBe(e.id);
    const wave = untilWave(w);
    expect(wave.fz).toBeCloseTo(-1, 6);
    const hits = ofType(run(w, 40), "hit").filter((h) => h.moveId === "crescent");
    expect(hits.map((h) => h.targetId)).toContain(e.id);
  });

  it("quanh người không có quái nào trong tầm thì bắn đúng hướng chuột", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    addEnemy(w, "dummy", 0, -((MOVES.crescent.params?.["aimRange"] ?? 10) + 3));
    pressQ(w, 1, 0);
    expect(p.aimTargetId).toBe(-1);
    const wave = untilWave(w);
    expect(wave.fx).toBeCloseTo(1, 6);
  });

  it("đổi hành động thì bỏ mục tiêu khóa", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    addEnemy(w, "dummy", 6, 0);
    pressQ(w, 1, 0);
    expect(p.aimTargetId).toBeGreaterThanOrEqual(0);
    run(w, secondsToTicks(MOVES.crescent.duration) + 2);
    expect(p.aimTargetId).toBe(-1);
  });

  it("hitbox sóng khớp phần sáng của hình (rộng hơn bán kính dùng để vẽ)", () => {
    const c = PROJECTILES["crescent"]!;
    expect(c.radius).toBeGreaterThan(c.visualRadius ?? 0);
    expect(c.radius).toBeCloseTo(1.2, 6);
  });
});

function dummyRadius(): number {
  return addEnemy(makeWorld(), "dummy", 0, 0).radius;
}
