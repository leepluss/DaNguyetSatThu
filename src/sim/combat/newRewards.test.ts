import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HEROES } from "../../data/heroes";
import { REWARDS, REWARD_LIST, REWARD_TUNING, computeMods, defaultMods } from "../../data/rewards";
import type { PlayerMods } from "../../data/rewards";
import type { EnemyEntity, PlayerEntity } from "../core/entity";
import type { World } from "../core/world";
import { rollRewardChoices } from "../run/rewardOffer";
import { Rng } from "../core/rng";
import { addEnemy, addPlayer, makeWorld, ofType, run } from "../testkit";
import { hitEnemy, hitPlayer, hitSpec } from "./damage";

const savedCrit = HEROES.daLiem.critChance;
beforeEach(() => {
  HEROES.daLiem.critChance = 0;
});
afterEach(() => {
  HEROES.daLiem.critChance = savedCrit;
});

function spec(damage: number, moveId = "test"): typeof hitSpec {
  Object.assign(hitSpec, { moveId, damage, knockback: 0, stagger: 0, hitstop: 0, weight: 0, gauge: 0, markBonus: 0, dirX: 0, dirZ: 0 });
  return hitSpec;
}

function setup(m: Partial<PlayerMods> = {}, archetype = "dummy"): { w: World; p: PlayerEntity; e: EnemyEntity } {
  const w = makeWorld();
  const p = addPlayer(w);
  p.mods = { ...defaultMods(), ...m };
  const e = addEnemy(w, archetype, 0, 5, 0, -1);
  w.drainEvents();
  return { w, p, e };
}

function dmgOf(s: { w: World; p: PlayerEntity; e: EnemyEntity }, damage = 20, moveId = "test"): number {
  hitEnemy(s.w, s.p, s.p.id, s.p.x, s.p.z, s.e, spec(damage, moveId));
  return ofType(s.w.drainEvents(), "hit")[0]!.damage;
}

describe("danh sách ân thưởng mới", () => {
  it("có thêm 20 ân thưởng, trong đó 7 ân kết hợp, đủ chữ và id duy nhất", () => {
    const ids = REWARD_LIST.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    const combos = REWARD_LIST.filter((r) => r.category === "combo");
    expect(combos).toHaveLength(7);
    expect(REWARD_LIST.length).toBeGreaterThanOrEqual(39);
    for (const r of REWARD_LIST) {
      expect(r.desc.length).toBeGreaterThan(0);
      for (const need of r.requires ?? []) expect(REWARDS[need]).toBeDefined();
    }
  });

  it("ân kết hợp chỉ xuất hiện khi đã có đủ hai ân gốc", () => {
    const rng = new Rng(5);
    const none = { rewards: {} as Record<string, number>, order: [] as string[], offer: null };
    const seen = rollRewardChoices(rng, none, false, 200).map((c) => c.rewardId);
    expect(seen.some((id) => REWARDS[id]?.category === "combo")).toBe(false);
    const half = { rewards: { orb_fire: 1 } as Record<string, number>, order: [], offer: null };
    expect(rollRewardChoices(rng, half, false, 200).some((c) => c.rewardId === "frostfire")).toBe(false);
    const both = { rewards: { orb_fire: 1, orb_ice: 1 } as Record<string, number>, order: [], offer: null };
    expect(rollRewardChoices(rng, both, false, 200).some((c) => c.rewardId === "frostfire")).toBe(true);
  });

  it("computeMods áp đúng các trường mới", () => {
    const m = computeMods({ bloodRage: 2, comboKeep: 3, thorns: 1, ironThorns: 1, bloodFeast: 1 });
    expect(m.lowHpDamageAdd).toBeCloseTo(0.3);
    expect(m.comboTimeMul).toBeCloseTo(2);
    expect(m.thornsDamage).toBe(10);
    expect(m.thornsMul).toBe(3);
    expect(m.eclipseDamageAdd).toBeCloseTo(0.25);
    expect(m.eclipseKillHealMul).toBe(3);
  });
});

describe("hiệu ứng ân thưởng mới", () => {
  it("Huyết Chiến chỉ tăng sát thương khi máu dưới ngưỡng", () => {
    const s = setup({ lowHpDamageAdd: 0.5 });
    expect(dmgOf(s)).toBe(20);
    s.p.hp = Math.floor(s.p.maxHp * REWARD_TUNING.lowHpPct) - 1;
    expect(dmgOf(s)).toBe(30);
  });

  it("Tiên Phát chỉ tăng đòn đầu lên quái đầy máu", () => {
    const s = setup({ fullHpDamageAdd: 0.5 });
    expect(dmgOf(s, 10)).toBe(15);
    expect(dmgOf(s, 10)).toBe(10);
  });

  it("Băng Hỏa Tương Khắc tăng sát thương lên quái đang chậm", () => {
    const s = setup({ slowedDamageAdd: 0.5 });
    expect(dmgOf(s)).toBe(20);
    s.e.slowTicks = 60;
    s.e.slowAmount = 0.3;
    expect(dmgOf(s)).toBe(30);
  });

  it("Tử Thần Phán Quyết kết liễu quái thường dưới ngưỡng", () => {
    const s = setup({ executeBelow: 0.15 });
    s.e.hp = Math.floor(s.e.maxHp * 0.15) + 5;
    hitEnemy(s.w, s.p, s.p.id, s.p.x, s.p.z, s.e, spec(6));
    const ev = s.w.drainEvents();
    expect(ofType(ev, "hit")[0]!.killed).toBe(true);
    expect(ofType(ev, "death").some((d) => d.id === s.e.id)).toBe(true);
  });

  it("Gai Huyết phản sát thương lên quái đánh mình", () => {
    const s = setup({ thornsDamage: 12 });
    const hp = s.e.hp;
    hitPlayer(s.w, s.e.id, s.e.x, s.e.z, s.p, 5, 0, 0, 0, "bite");
    const hits = ofType(s.w.drainEvents(), "hit").filter((h) => h.targetId === s.e.id);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.moveId).toBe("thorns");
    expect(s.e.hp).toBe(hp - 12);
  });

  it("Huyết Ẩm hồi máu khi chí mạng", () => {
    const s = setup({ critChanceAdd: 1, critHeal: 3 });
    s.p.hp = 50;
    dmgOf(s);
    expect(s.p.hp).toBe(53);
  });

  it("Độc Nhận tẩm độc, Ấn Nguyệt đánh dấu khi chí mạng", () => {
    const s = setup({ hitPoisonDps: 5, critChanceAdd: 1, critMarkChance: 1 });
    dmgOf(s);
    expect(s.e.poisonTicks).toBeGreaterThan(0);
    expect(s.e.markTicks).toBeGreaterThan(0);
  });

  it("Lôi Nhãn Liên Kích: chí mạng phóng sét sang quái gần", () => {
    const s = setup({ critChanceAdd: 1, critChain: 2 });
    const b = addEnemy(s.w, "dummy", 1.5, 5, 0, -1);
    const c = addEnemy(s.w, "dummy", -1.5, 5, 0, -1);
    s.w.drainEvents();
    hitEnemy(s.w, s.p, s.p.id, s.p.x, s.p.z, s.e, spec(20));
    const ev = s.w.drainEvents();
    expect(ofType(ev, "chain")).toHaveLength(2);
    const chained = ofType(ev, "hit").filter((h) => h.moveId === "critChain").map((h) => h.targetId).sort();
    expect(chained).toEqual([b.id, c.id].sort());
  });

  it("Huyết Bạo: quái chết để lại vụ nổ gây sát thương quanh đó", () => {
    const s = setup({ killBlastDamage: 25 });
    const near = addEnemy(s.w, "dummy", 1, 5, 0, -1);
    s.w.drainEvents();
    s.e.hp = 1;
    hitEnemy(s.w, s.p, s.p.id, s.p.x, s.p.z, s.e, spec(5));
    const ev = run(s.w, REWARD_TUNING.killBlastDelayTicks + 3);
    const blast = ofType(ev, "hit").filter((h) => h.moveId === "bloodBurst" && h.targetId === near.id);
    expect(blast).toHaveLength(1);
  });

  it("Tràn Nguyệt nạp Huyết Nguyệt khi giết quái", () => {
    const s = setup({ killGauge: 8 });
    s.e.hp = 1;
    const before = s.p.gauge;
    dmgOf(s, 5);
    expect(s.p.gauge).toBeCloseTo(before + 8);
  });
});
