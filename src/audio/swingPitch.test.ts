import { describe, expect, it } from "vitest";
import { MOVES, type MoveDef } from "../data/moves";
import { SWING_PITCH, comboStep, playerSwingPitch, swingSample } from "./swingPitch";

interface ChainHit {
  moveId: string;
  hitIndex: number;
  weight: number;
}

function basicChain(): ChainHit[] {
  const moves = MOVES as Record<string, MoveDef>;
  const out: ChainHit[] = [];
  let id = "atk1";
  for (let guard = 0; guard < 10; guard++) {
    const def = moves[id];
    if (!def) break;
    def.hits.forEach((h, i) => out.push({ moveId: id, hitIndex: i, weight: h.weight }));
    if (!def.next || def.next === "atk1") break;
    id = def.next;
  }
  return out;
}

const rateOf = (h: ChainHit): number => playerSwingPitch(h.moveId, h.hitIndex, h.weight, true).rate;

describe("cao độ tiếng vung theo chuỗi đánh thường", () => {
  it("chuỗi đi đủ 4 nhát và nhát nào cũng có bậc cao độ", () => {
    const chain = basicChain();
    expect([...new Set(chain.map((h) => h.moveId))]).toEqual(["atk1", "atk2", "atk3", "atk4"]);
    for (const h of chain) expect(comboStep(h.moveId, h.hitIndex), `${h.moveId}#${h.hitIndex}`).not.toBeNull();
  });

  it("nhát đầu giữ nguyên tiếng gốc, mỗi nhát sau cao hơn nhát trước", () => {
    const firstHits = basicChain().filter((h) => h.hitIndex === 0);
    expect(rateOf(firstHits[0]!)).toBe(1);
    for (let i = 1; i < firstHits.length; i++) {
      expect(rateOf(firstHits[i]!), firstHits[i]!.moveId).toBeGreaterThan(rateOf(firstHits[i - 1]!));
    }
  });

  it("hai nhát kế tiếp cùng một tiếng cách nhau rõ hơn độ lệch ngẫu nhiên", () => {
    const j = SWING_PITCH.comboJitter;
    const bySample = new Map<string, ChainHit[]>();
    for (const h of basicChain()) {
      const list = bySample.get(swingSample(h.weight)) ?? [];
      list.push(h);
      bySample.set(swingSample(h.weight), list);
    }
    expect(bySample.get("swing_light")?.length).toBeGreaterThanOrEqual(2);
    expect(bySample.get("swing_heavy")?.length).toBeGreaterThanOrEqual(2);
    for (const [, list] of bySample) {
      for (let i = 1; i < list.length; i++) {
        const lo = rateOf(list[i]!) * (1 - j);
        const hi = rateOf(list[i - 1]!) * (1 + j);
        expect(lo, `${list[i - 1]!.moveId} -> ${list[i]!.moveId}`).toBeGreaterThan(hi);
      }
    }
  });

  it("cả chuỗi chỉ lên vừa phải, không thành tiếng rít", () => {
    const rates = basicChain().map(rateOf);
    expect(Math.max(...rates)).toBeLessThan(1.3);
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(1);
  });

  it("ngoài chuỗi giữ nguyên như cũ", () => {
    expect(playerSwingPitch("atk4", 0, 2, false)).toEqual({ rate: SWING_PITCH.finisherRate });
    expect(playerSwingPitch("atk2", 0, 0, false)).toEqual({ rate: 1 });
    expect(playerSwingPitch("eclipseFinisher", 0, MOVES.eclipseFinisher.hits[0]!.weight, true)).toEqual({ rate: 0.92 });
    expect(playerSwingPitch("pursuit", 0, MOVES.pursuit.hits[0]!.weight, true)).toEqual({ rate: 1 });
    expect(playerSwingPitch("??", 0, 0, true)).toEqual({ rate: 1 });
  });
});
