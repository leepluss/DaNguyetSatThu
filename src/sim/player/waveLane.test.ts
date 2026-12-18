import { describe, expect, it } from "vitest";
import { PROJECTILES } from "../../data/moves";
import { spawnTypedProjectile } from "../combat/projectiles";
import { addEnemy, addPlayer, makeWorld, ofType, run } from "../testkit";
import { WAVE_SPAWN_OFFSET, inWaveLane, waveLane } from "./reach";

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function laneGap(px: number, pz: number, dx: number, dz: number, ex: number, ez: number, er: number): number {
  const lane = waveLane("eclipseWave")!;
  const rx = ex - px;
  const rz = ez - pz;
  const along = Math.min(lane.last, Math.max(lane.first, rx * dx + rz * dz));
  return Math.hypot(rx - dx * along, rz - dz * along) - lane.radius - er;
}

describe("vùng sóng kiếm Huyết Nguyệt", () => {
  it("lấy số liệu từ chính đường đạn", () => {
    const lane = waveLane("eclipseWave")!;
    const def = PROJECTILES.eclipseWave!;
    expect(lane.radius).toBe(def.radius);
    expect(lane.first).toBeCloseTo(WAVE_SPAWN_OFFSET + def.speed / 60, 6);
    expect(lane.last).toBeGreaterThan(4);
    expect(waveLane("khong-co")).toBeNull();
  });

  it("quái trong vùng thì sóng trúng, ngoài vùng thì trượt", () => {
    const r = rng(11);
    let inside = 0;
    let outside = 0;
    for (let i = 0; i < 160; i++) {
      const w = makeWorld();
      const p = addPlayer(w);
      const a = r() * Math.PI * 2;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      const ex = (r() * 2 - 1) * 6.5;
      const ez = (r() * 2 - 1) * 6.5;
      const e = addEnemy(w, "dummy", ex, ez);
      if (Math.abs(laneGap(p.x, p.z, dx, dz, e.x, e.z, e.radius)) < 0.05) continue;
      const lane = waveLane("eclipseWave")!;
      const want = inWaveLane(lane, p.x, p.z, dx, dz, e.x, e.z, e.radius);
      spawnTypedProjectile(w, p.id, p.team, "eclipseWave", p.x + dx * WAVE_SPAWN_OFFSET, p.z + dz * WAVE_SPAWN_OFFSET, dx, dz);
      const ev = run(w, 40);
      const hit = ofType(ev, "hit").some((h) => h.targetId === e.id && h.moveId === "eclipseWave");
      expect(hit, `lần ${i}: quái (${ex.toFixed(2)}, ${ez.toFixed(2)}) hướng (${dx.toFixed(2)}, ${dz.toFixed(2)})`).toBe(want);
      if (want) inside++;
      else outside++;
    }
    expect(inside).toBeGreaterThan(5);
    expect(outside).toBeGreaterThan(5);
  });
});
