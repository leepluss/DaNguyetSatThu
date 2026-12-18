import { describe, expect, it } from "vitest";
import { ENEMIES } from "../data/enemies";
import { DEFAULT_HERO } from "../data/heroes";
import { COMBAT } from "../data/moves";
import { STAGES } from "../data/stages";
import type { StageConfig } from "../data/stages";
import { shapeReach } from "../sim/combat/shapes";
import type { EnemyEntity, PlayerEntity } from "../sim/core/entity";
import { SimEventBus } from "../sim/core/events";
import type { InputCommand } from "../sim/core/input";
import { setupRun, worldOptionsForStage } from "../sim/core/scenario";
import { World } from "../sim/core/world";
import { beginEnemyAttack, setEnemyState } from "../sim/enemy/enemyState";
import { addHazard } from "../sim/run/hazards";
import { addEnemy, addPlayer, makeWorld, runBotCommand } from "../sim/testkit";
import { AutoPilot } from "./autoPilot";

const MAX_TICKS = 60 * 60 * 12;

interface Out {
  victory: boolean;
  rooms: number;
  damageTaken: number;
}

function play(stage: StageConfig, seed: number, useAuto: boolean): Out {
  const w = new World(worldOptionsForStage(stage, seed));
  const bus = new SimEventBus();
  const pilot = new AutoPilot(bus);
  setupRun(w, stage, [{ playerId: 0, heroId: DEFAULT_HERO }]);
  bus.dispatch(w.drainEvents());
  const cmd: InputCommand = { moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, buttons: 0, choice: 0 };
  const cmds = new Map<number, InputCommand>([[0, cmd]]);
  for (let i = 0; i < MAX_TICKS; i++) {
    const s = w.run.state;
    if (s.phase === "victory" || s.phase === "defeat") break;
    if (useAuto) pilot.command(w, 0, cmd);
    else runBotCommand(w, cmd);
    w.step(cmds);
    bus.dispatch(w.drainEvents());
  }
  const s = w.run.state;
  pilot.dispose();
  return { victory: s.phase === "victory", rooms: s.stats.roomsCleared, damageTaken: s.stats.damageTaken };
}

interface Rig {
  w: World;
  bus: SimEventBus;
  pilot: AutoPilot;
  p: PlayerEntity;
  hitsOnHero: string[];
  run(ticks: number, each?: () => void): void;
}

function rig(seed: number): Rig {
  const w = makeWorld(seed);
  const bus = new SimEventBus();
  const pilot = new AutoPilot(bus);
  const p = addPlayer(w, 0, 0);
  const cmd: InputCommand = { moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, buttons: 0, choice: 0 };
  const cmds = new Map<number, InputCommand>([[0, cmd]]);
  const hitsOnHero: string[] = [];
  bus.on("hit", (e) => {
    if (e.targetId === p.id) hitsOnHero.push(e.moveId);
  });
  return {
    w,
    bus,
    pilot,
    p,
    hitsOnHero,
    run(ticks, each) {
      bus.dispatch(w.drainEvents());
      for (let i = 0; i < ticks; i++) {
        pilot.command(w, 0, cmd);
        w.step(cmds);
        bus.dispatch(w.drainEvents());
        each?.();
      }
    },
  };
}

function gapTo(p: PlayerEntity, e: EnemyEntity): number {
  return Math.hypot(e.x - p.x, e.z - p.z) - p.radius - e.radius;
}

describe("tự đánh (AutoPilot)", () => {
  it("tự qua phòng: đánh, chọn phần thưởng, đi ra cửa", () => {
    const stage = STAGES["1-1"]!;
    const out = play(stage, 7, true);
    expect(out.rooms).toBeGreaterThanOrEqual(5);
  });

  it("né đòn: mất ít máu hơn bot đứng đánh của bộ cân bằng", () => {
    const stage = STAGES["1-1"]!;
    let auto = 0;
    let plain = 0;
    for (const seed of [3, 11, 29]) {
      const a = play(stage, seed, true);
      const b = play(stage, seed, false);
      auto += a.damageTaken / Math.max(1, a.rooms);
      plain += b.damageTaken / Math.max(1, b.rooms);
    }
    expect(auto).toBeLessThan(plain * 0.5);
  });

  it("Huyết Nguyệt: đủ nộ và đông quái thì bật F, rồi đứng ngoài tầm cắn mà chém sóng kiếm", () => {
    const r = rig(5);
    r.p.gauge = COMBAT.gaugeMax;
    r.p.cooldowns = [9999, 9999, 9999];
    const foes = [addEnemy(r.w, "swarm", 4, 2), addEnemy(r.w, "swarm", -4, 2), addEnemy(r.w, "swarm", 0, 4.5), addEnemy(r.w, "swarm", 3, -3)];
    let eclipse = false;
    let waves = 0;
    let gapSum = 0;
    let gapN = 0;
    r.bus.on("eclipse", (e) => {
      if (e.active) eclipse = true;
    });
    r.bus.on("hit", (e) => {
      if (e.moveId === "eclipseWave") waves++;
    });
    r.run(60 * 6, () => {
      if (r.p.eclipseTicks <= 0 || r.p.action === "skill") return;
      const alive = foes.filter((e) => e.hp > 0 && e.state !== "spawn");
      if (alive.length === 0) return;
      gapSum += Math.min(...alive.map((e) => gapTo(r.p, e)));
      gapN++;
    });
    const biteGap = shapeReach(ENEMIES.swarm.attacks.bite.shape) - ENEMIES.swarm.radius;
    expect(eclipse).toBe(true);
    expect(waves).toBeGreaterThan(5);
    expect(gapN).toBeGreaterThan(30);
    expect(gapSum / gapN).toBeGreaterThan(biteGap + 0.25);
    expect(r.hitsOnHero.filter((m) => m === "bite").length).toBeLessThanOrEqual(2);
  });

  it("Huyết Nguyệt: quái tinh anh chưa hở thì giữ khoảng cách và chỉ chém sóng", () => {
    const r = rig(6);
    r.p.eclipseTicks = 600;
    const e = addEnemy(r.w, "elite", 0, 5.5, 0, -1);
    let minGap = Infinity;
    let waves = 0;
    r.bus.on("hit", (h) => {
      if (h.moveId === "eclipseWave" && h.targetId === e.id) waves++;
    });
    r.run(150, () => {
      minGap = Math.min(minGap, gapTo(r.p, e));
    });
    expect(waves).toBeGreaterThan(2);
    expect(minGap).toBeGreaterThan(2.5);
    expect(r.hitsOnHero).toEqual([]);
  });

  it("Huyết Nguyệt: quái tinh anh bị choáng thì lao vào đánh cận chiến", () => {
    const r = rig(6);
    r.p.eclipseTicks = 600;
    r.p.cooldowns = [9999, 9999, 9999];
    const e = addEnemy(r.w, "elite", 0, 5.5, 0, -1);
    setEnemyState(e, "stagger");
    e.stateDuration = 150;
    let minGap = Infinity;
    let melee = 0;
    r.bus.on("hit", (h) => {
      if (h.targetId === e.id && h.moveId.startsWith("atk")) melee++;
    });
    r.run(90, () => {
      minGap = Math.min(minGap, gapTo(r.p, e));
    });
    expect(minGap).toBeLessThan(1.6);
    expect(melee).toBeGreaterThan(0);
  });

  it("hết lướt mà đòn diện rộng sắp nổ thì dùng F (bất tử lúc vào Huyết Nguyệt) để né", () => {
    const r = rig(7);
    r.p.gauge = COMBAT.gaugeMax;
    r.p.dashCharges = 0;
    r.p.dashRechargeTicks = 9999;
    r.p.cooldowns[1] = 9999;
    addHazard(r.w, {
      kind: "slam",
      hits: r.p.team,
      sourceId: 0,
      x: 0,
      z: 0,
      radius: 4.5,
      delayTicks: 24,
      damage: 30,
      knockback: 0,
      hitstop: 0,
      stagger: 0,
      weight: 0,
      moveId: "testSlam",
    });
    let eclipse = false;
    r.bus.on("eclipse", (e) => {
      if (e.active) eclipse = true;
    });
    r.run(40);
    expect(eclipse).toBe(true);
    expect(r.hitsOnHero).not.toContain("testSlam");
  });

  it("đòn lao bám hướng của boss: chờ boss khóa hướng rồi mới né, không bị trúng", () => {
    for (const seed of [8, 9, 10]) {
      const r = rig(seed);
      const boss = addEnemy(r.w, "boss2", 0, 6, 0, -1);
      beginEnemyAttack(r.w, boss, "dashStrike");
      r.run(75);
      expect(r.hitsOnHero, `seed ${seed}`).not.toContain("dashStrike");
    }
  });
});
