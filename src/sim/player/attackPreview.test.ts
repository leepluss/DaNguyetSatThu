import { describe, expect, it } from "vitest";
import { Button, emptyCommand, sanitizeCommand } from "../core/input";
import type { InputCommand } from "../core/input";
import type { PlayerEntity } from "../core/entity";
import type { World } from "../core/world";
import { addEnemy, addPlayer, frame, makeWorld, ofType, run } from "../testkit";
import { fillAimContext, predictAttackTarget, type AimContext } from "./actions";

const aim: AimContext = { baseX: 0, baseZ: 1, explicit: false, moving: false, moveDirX: 0, moveDirZ: 0 };

function predict(w: World, p: PlayerEntity, c: Partial<InputCommand>): number {
  const cmd = sanitizeCommand({ ...emptyCommand(), ...c });
  fillAimContext(aim, cmd, p);
  return predictAttackTarget(w, p, aim)?.id ?? -1;
}

function attackDir(w: World, c: Partial<InputCommand>): { x: number; z: number } {
  const start = ofType(run(w, 1, frame({ ...c, buttons: Button.Attack })), "actionStart")[0];
  if (!start) throw new Error("không ra đòn");
  return { x: start.dirX, z: start.dirZ };
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe("dự đoán mục tiêu đòn thường", () => {
  it("quái trong hình nón trước chuột", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const e = addEnemy(w, "dummy", 3, 1);
    expect(predict(w, p, { aimX: 1 })).toBe(e.id);
    const d = attackDir(w, { aimX: 1 });
    expect(Math.atan2(d.z, d.x)).toBeCloseTo(Math.atan2(1, 3), 4);
  });

  it("quái sát lưng trong tầm chém vẫn bị nhắm", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const e = addEnemy(w, "dummy", -1.6, 0);
    expect(predict(w, p, { aimX: 1 })).toBe(e.id);
    expect(attackDir(w, { aimX: 1 }).x).toBeCloseTo(-1, 4);
  });

  it("có chuột thì quái xa ở sau lưng không bị nhắm", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    addEnemy(w, "dummy", -5, 0);
    expect(predict(w, p, { aimX: 1 })).toBe(-1);
    expect(attackDir(w, { aimX: 1 }).x).toBeCloseTo(1, 4);
  });

  it("không ngắm, không chạy: tự nhắm quái gần ở bất kỳ hướng nào", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const e = addEnemy(w, "dummy", -5, 0);
    expect(predict(w, p, {})).toBe(e.id);
    expect(attackDir(w, {}).x).toBeCloseTo(-1, 4);
  });

  it("không làm thay đổi trạng thái nhân vật hay thế giới", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    addEnemy(w, "dummy", 2, 2);
    const before = JSON.stringify(p);
    const tick = w.tick;
    predict(w, p, { aimX: 0.6, aimZ: 0.8, moveX: 1 });
    expect(JSON.stringify(p)).toBe(before);
    expect(w.tick).toBe(tick);
  });

  it("khớp hướng đòn thật trên 60 bố cục ngẫu nhiên", () => {
    const r = rng(7);
    for (let i = 0; i < 60; i++) {
      const w = makeWorld(i + 1);
      const p = addPlayer(w);
      const ids = new Map<number, { x: number; z: number }>();
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2;
        const d = 1.2 + r() * 7;
        const e = addEnemy(w, "dummy", Math.cos(a) * d, Math.sin(a) * d);
        ids.set(e.id, { x: e.x, z: e.z });
      }
      const c: Partial<InputCommand> = {};
      const mode = r();
      if (mode < 0.5) {
        const a = r() * Math.PI * 2;
        c.aimX = Math.cos(a);
        c.aimZ = Math.sin(a);
      } else if (mode < 0.8) {
        const a = r() * Math.PI * 2;
        c.moveX = Math.cos(a);
        c.moveZ = Math.sin(a);
      }
      const want = predict(w, p, c);
      const base = { x: aim.baseX, z: aim.baseZ };
      const got = attackDir(w, c);
      const t = ids.get(want);
      const exp = t ? { x: t.x, z: t.z } : base;
      const len = Math.hypot(exp.x, exp.z);
      expect(got.x, `bố cục ${i}`).toBeCloseTo(exp.x / len, 3);
      expect(got.z, `bố cục ${i}`).toBeCloseTo(exp.z / len, 3);
    }
  });
});
