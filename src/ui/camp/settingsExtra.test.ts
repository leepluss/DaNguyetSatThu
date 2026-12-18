import { describe, expect, it } from "vitest";
import { newSave } from "../../meta/save";
import { progressTiles } from "./settingsExtra";

describe("progressTiles", () => {
  it("shows a dash for the abyss and zeros on a new save", () => {
    const tiles = new Map(progressTiles(newSave(1)));
    expect(tiles.size).toBe(8);
    expect(tiles.get("set.p.runs")).toBe("0");
    expect(tiles.get("set.p.deep")).toBe("—");
    expect(tiles.get("set.p.stars")).toMatch(/^0\/\d+$/);
  });

  it("sums kills and sigil levels", () => {
    const d = newSave(1);
    d.codex.kills = { a: 3, b: 4 };
    d.sigils = { x: 2, y: 1 };
    d.depths = { z: 5 };
    const tiles = new Map(progressTiles(d));
    expect(tiles.get("set.p.kills")).toBe("7");
    expect(tiles.get("set.p.sigil")).toMatch(/^3\//);
    expect(tiles.get("set.p.deep")).toMatch(/^5\//);
  });
});
