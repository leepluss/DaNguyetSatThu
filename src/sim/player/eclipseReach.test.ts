import { describe, expect, it } from "vitest";
import { COMBAT } from "../../data/moves";
import { Button } from "../core/input";
import { addEnemy, addPlayer, frame, makeWorld, ofType, run } from "../testkit";
import { basicAttackReach, waveReach } from "./reach";

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function eclipseWorld(ex: number, ez: number) {
  const w = makeWorld();
  const p = addPlayer(w);
  p.eclipseTicks = 9999;
  const e = addEnemy(w, "dummy", ex, ez);
  return { w, p, e };
}

describe("vòng Huyết Nguyệt Thực: chém từ xa", () => {
  it("vòng lớn hơn tầm chém thường và tầm tự nhắm, vẫn vừa màn hình điện thoại", () => {
    expect(waveReach("eclipseWave")).toBeGreaterThan(COMBAT.autoAimRange);
    expect(waveReach("eclipseWave")).toBeLessThanOrEqual(6);
    const w = makeWorld();
    expect(waveReach("eclipseWave")).toBeGreaterThan(basicAttackReach(addPlayer(w)) * 2);
    expect(w.arenaHalfSize).toBeGreaterThan(waveReach("eclipseWave"));
  });

  it("quái ở bất kỳ hướng nào trong vòng: quay về nó, đứng yên, sóng trúng", () => {
    const r = rng(5);
    const reach = waveReach("eclipseWave");
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2;
      const { w, p, e } = eclipseWorld(0, 0);
      const d = basicAttackReach(p) + 1 + r() * (reach - basicAttackReach(p) - 1.5);
      e.x = e.prevX = Math.cos(a) * d;
      e.z = e.prevZ = Math.sin(a) * d;
      const aim = r() * Math.PI * 2;
      const ev = run(w, 40, frame({ aimX: Math.cos(aim), aimZ: Math.sin(aim), buttons: Button.Attack }));
      const start = ofType(ev, "actionStart").find((s) => s.slot === "attack");
      expect(start, `lần ${i}`).toBeDefined();
      expect(Math.atan2(start!.dirZ, start!.dirX)).toBeCloseTo(Math.atan2(e.z, e.x), 1);
      expect(Math.hypot(p.x, p.z), `lần ${i}: nhân vật bị lao đi`).toBeLessThan(0.05);
      expect(ofType(ev, "hit").some((h) => h.targetId === e.id && h.moveId === "eclipseWave"), `lần ${i}`).toBe(true);
    }
  });

  it("quái ngoài vòng: không bẻ hướng, không trúng", () => {
    const reach = waveReach("eclipseWave");
    const { w, e } = eclipseWorld(0, -(reach + 0.4 + 0.6));
    const ev = run(w, 40, frame({ aimX: 1, aimZ: 0, buttons: Button.Attack }));
    const start = ofType(ev, "actionStart").find((s) => s.slot === "attack")!;
    expect(start.dirX).toBeCloseTo(1, 3);
    expect(ofType(ev, "hit").some((h) => h.targetId === e.id)).toBe(false);
  });

  it("không bật Huyết Nguyệt thì vẫn tự nhắm như cũ", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    addEnemy(w, "dummy", 0, -7);
    const ev = run(w, 2, frame({ aimX: 1, aimZ: 0, buttons: Button.Attack }));
    const start = ofType(ev, "actionStart").find((s) => s.slot === "attack")!;
    expect(start.dirX).toBeCloseTo(1, 3);
    expect(p.eclipseTicks).toBe(0);
  });
});
