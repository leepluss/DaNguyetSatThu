import { describe, expect, it } from "vitest";
import {
  Fling,
  impulseFromHit,
  reactionScales,
  Recoil,
  RECOIL,
  toLocal,
  type HitImpulse,
} from "./hitReact";

type HitIn = Parameters<typeof impulseFromHit>[0];

function hit(o: Partial<HitIn> = {}): HitIn {
  return { x: 0, z: 0, dirX: 1, dirZ: 0, moveId: "atk1", weight: 0, crit: false, armored: false, ...o };
}

function imp(o: Partial<HitImpulse> = {}): HitImpulse {
  return { dirX: 1, dirZ: 0, power: 1, armored: false, heavy: false, crit: false, ...o };
}

function runFling(f: Fling, limit = Infinity, startX = 0): { x: number; z: number; peak: number; time: number } {
  const pos = { x: startX, z: 0 };
  let peak = 0;
  let time = 0;
  while (f.moving && time < 5) {
    f.step(1 / 60, pos, limit);
    peak = Math.max(peak, f.height);
    time += 1 / 60;
  }
  return { x: pos.x, z: pos.z, peak, time };
}

describe("impulseFromHit", () => {
  it("dùng hướng đòn của sim, độ mạnh theo độ nặng, chí mạng mạnh hơn", () => {
    const light = impulseFromHit(hit({ dirX: 0.6, dirZ: 0.8 }), null)!;
    expect(light.dirX).toBeCloseTo(0.6);
    expect(light.dirZ).toBeCloseTo(0.8);
    expect(light.power).toBeCloseTo(0.5);
    expect(light.heavy).toBe(false);
    expect(impulseFromHit(hit({ weight: 1 }), null)!.power).toBeCloseTo(0.75);
    const heavy = impulseFromHit(hit({ weight: 2, crit: true }), null)!;
    expect(heavy.heavy).toBe(true);
    expect(heavy.crit).toBe(true);
    expect(heavy.power).toBeCloseTo(1.2);
  });

  it("giáp đỡ đòn (sim để hướng 0): lấy lại hướng từ điểm trúng tới tâm mục tiêu", () => {
    const r = impulseFromHit(hit({ x: 2, z: 2.5, dirX: 0, dirZ: 0, armored: true, weight: 1 }), { x: 2, z: 3 })!;
    expect(r.dirX).toBeCloseTo(0);
    expect(r.dirZ).toBeCloseTo(1);
    expect(r.armored).toBe(true);
  });

  it("độc ngấm không làm giật người; không suy ra được hướng thì bỏ qua", () => {
    expect(impulseFromHit(hit({ moveId: "poison" }), null)).toBeNull();
    expect(impulseFromHit(hit({ dirX: 0, dirZ: 0 }), null)).toBeNull();
    expect(impulseFromHit(hit({ x: 1, z: 1, dirX: 0, dirZ: 0 }), { x: 1, z: 1 })).toBeNull();
  });
});

describe("reactionScales", () => {
  it("quái nặng giật ít hơn, boss và bù nhìn không bị hất xác", () => {
    const swarm = reactionScales("swarm");
    const elite = reactionScales("elite");
    const boss = reactionScales("boss");
    expect(swarm.recoil).toBeCloseTo(1);
    expect(swarm.fling).toBe(1);
    expect(elite.recoil).toBeLessThan(swarm.recoil);
    expect(elite.recoil).toBeGreaterThan(boss.recoil);
    expect(boss.recoil).toBeGreaterThan(0.3);
    expect(boss.fling).toBe(0);
    expect(reactionScales("dummy").fling).toBe(0);
    expect(reactionScales("khong-co")).toEqual({ recoil: 1, fling: 1 });
  });
});

describe("Recoil", () => {
  it("ngả ngay ở khung trúng, đứng yên khi dừng hình, nảy về chỗ sau khoảng 0,1 giây", () => {
    const r = new Recoil();
    r.kick(imp({ dirX: 0, dirZ: 1 }));
    expect(r.z).toBeCloseTo(RECOIL.lean);
    expect(r.x).toBe(0);
    for (let i = 0; i < 6; i++) r.update(0);
    expect(r.z).toBeCloseTo(RECOIL.lean);
    for (let i = 0; i < 6; i++) r.update(1 / 60);
    expect(Math.abs(r.z)).toBeLessThan(RECOIL.lean * 0.15);
    for (let i = 0; i < 3; i++) r.update(1 / 60);
    expect(r.z).toBeLessThan(0);
    expect(r.z).toBeGreaterThan(-RECOIL.lean * 0.3);
    for (let i = 0; i < 60; i++) r.update(1 / 60);
    expect(r.active).toBe(false);
    expect(r.z).toBe(0);
  });

  it("kết quả không phụ thuộc tốc độ khung hình", () => {
    const a = new Recoil();
    const b = new Recoil();
    a.kick(imp({ dirX: 0.6, dirZ: 0.8 }));
    b.kick(imp({ dirX: 0.6, dirZ: 0.8 }));
    for (let i = 0; i < 3; i++) a.update(1 / 30);
    for (let i = 0; i < 12; i++) b.update(1 / 120);
    expect(a.x).toBeCloseTo(b.x, 9);
    expect(a.z).toBeCloseTo(b.z, 9);
  });

  it("giáp và quái nặng giật ít hơn; nhiều đòn dồn vào nhau không ngả quá giới hạn", () => {
    const armored = new Recoil();
    armored.kick(imp({ armored: true }));
    expect(armored.x).toBeCloseTo(RECOIL.lean * RECOIL.armoredMul);
    const heavyBody = new Recoil();
    heavyBody.kick(imp(), 0.5);
    expect(heavyBody.x).toBeCloseTo(RECOIL.lean * 0.5);
    const r = new Recoil();
    for (let i = 0; i < 5; i++) r.kick(imp({ power: 1.2 }));
    expect(Math.hypot(r.x, r.z)).toBeCloseTo(RECOIL.maxLean);
  });
});

describe("toLocal", () => {
  it("đổi hướng thế giới sang khung của root đang quay", () => {
    const out = { x: 0, z: 0 };
    toLocal(0.3, -0.2, 0, out);
    expect(out.x).toBeCloseTo(0.3);
    expect(out.z).toBeCloseTo(-0.2);
    toLocal(1, 0, Math.PI / 2, out);
    expect(out.x).toBeCloseTo(0);
    expect(out.z).toBeCloseTo(1);
    toLocal(0, -1, Math.PI / 2, out);
    expect(out.x).toBeCloseTo(1);
    expect(out.z).toBeCloseTo(0);
  });
});

describe("Fling", () => {
  it("đòn nhẹ đẩy xác trượt một đoạn ngắn, đòn nặng hất xa hơn, chí mạng xa hơn nữa", () => {
    const light = runFling(new Fling(imp({ power: 0.5 }), 1));
    const heavy = runFling(new Fling(imp({ power: 1, heavy: true }), 1));
    const heavyCrit = runFling(new Fling(imp({ power: 1.2, heavy: true, crit: true }), 1));
    expect(light.x).toBeGreaterThan(0.5);
    expect(light.x).toBeLessThan(0.9);
    expect(light.peak).toBe(0);
    expect(heavy.x).toBeGreaterThan(light.x * 2);
    expect(heavyCrit.x).toBeGreaterThan(heavy.x);
    expect(heavyCrit.z).toBeCloseTo(0);
    expect(heavyCrit.time).toBeLessThan(1.5);
  });

  it("đòn nặng làm xác nảy lên rồi rơi về đất", () => {
    const f = new Fling(imp({ power: 1, heavy: true }), 1);
    expect(f.airtime).toBeGreaterThan(0.2);
    const r = runFling(f);
    expect(r.peak).toBeGreaterThan(0.12);
    expect(f.height).toBe(0);
    expect(f.moving).toBe(false);
  });

  it("quái nặng văng ngắn và nảy thấp, hệ số 0 (boss) thì nằm yên", () => {
    const swarm = runFling(new Fling(imp({ heavy: true }), 1));
    const elite = runFling(new Fling(imp({ heavy: true }), 0.35));
    expect(elite.x).toBeLessThan(swarm.x * 0.4);
    expect(elite.peak).toBeLessThan(swarm.peak * 0.2);
    const boss = new Fling(imp({ heavy: true, crit: true }), 0);
    expect(boss.moving).toBe(false);
    expect(boss.airtime).toBe(0);
    const pos = { x: 1, z: 2 };
    boss.step(1 / 60, pos, 10);
    expect(pos).toEqual({ x: 1, z: 2 });
  });

  it("chạm tường thì dừng ở mép sân", () => {
    const r = runFling(new Fling(imp({ power: 1.2, heavy: true, crit: true }), 1), 10, 9.5);
    expect(r.x).toBe(10);
  });
});
