import { describe, expect, it } from "vitest";
import { MOVES } from "../../data/moves";
import { shapeHitsCircle } from "../combat/shapes";
import { addEnemy, addPlayer, makeWorld } from "../testkit";
import { basicAttackReach, enemyInBasicReach, radiusMulFor } from "./reach";

describe("tầm đánh thường (vòng dưới chân)", () => {
  it("bằng đúng bán kính vùng chém của atk1", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const shape = MOVES.atk1.hits[0]!.shape;
    expect(shape.kind).toBe("arc");
    expect(basicAttackReach(p)).toBe(shape.kind === "arc" ? shape.radius : NaN);
  });

  it("trong tầm theo vòng thì vùng chém atk1 chạm thân, ngoài tầm thì không", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const reach = basicAttackReach(p);
    const shape = MOVES.atk1.hits[0]!.shape;
    const inside = addEnemy(w, "dummy", 0, 0);
    inside.x = p.x;
    inside.z = p.z + reach + inside.radius - 0.01;
    expect(enemyInBasicReach(p, inside, reach)).toBe(true);
    expect(shapeHitsCircle(shape, p.x, p.z, 0, 1, inside.x, inside.z, inside.radius)).toBe(true);

    inside.z = p.z + reach + inside.radius + 0.01;
    expect(enemyInBasicReach(p, inside, reach)).toBe(false);
    expect(shapeHitsCircle(shape, p.x, p.z, 0, 1, inside.x, inside.z, inside.radius)).toBe(false);
  });

  it("quái đang hiện hình không tính là trong tầm (sim chưa cho chém)", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const e = addEnemy(w, "dummy", 1, 0);
    e.state = "spawn";
    expect(enemyInBasicReach(p, e, basicAttackReach(p))).toBe(false);
  });

  it("hệ số ân thưởng Loạn Vũ chỉ nới Loạn Vũ, không đổi tầm đánh thường", () => {
    const w = makeWorld();
    const p = addPlayer(w);
    const base = basicAttackReach(p);
    p.mods.whirlRadiusMul = 1.45;
    expect(radiusMulFor(p, "whirl")).toBe(1.45);
    expect(basicAttackReach(p)).toBe(base);
  });
});
