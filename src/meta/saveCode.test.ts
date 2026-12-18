import { describe, expect, it } from "vitest";
import { CHAPTERS } from "../data/chapters";
import { CODEX_ENEMIES } from "../data/codex";
import { EQUIP_LIST, EQUIP_TUNING, RARITIES } from "../data/equipment";
import { MEMORY_LIST } from "../data/memories";
import { SIGILS } from "../data/sigils";
import { STAGES } from "../data/stages";
import { Rng } from "../sim/core/rng";
import { encodeExport } from "./codec";
import { rollItem } from "./items";
import { healSave, newSave } from "./save";
import { ID_CATS, decodeSaveCode, encodeSaveCode, fromUrl64, idHash, idTable, packSave, toUrl64, unpackSave } from "./saveCode";
import type { SaveData } from "./types";

function bigSave(): SaveData {
  const d = newSave(7);
  const rng = new Rng(99);
  for (let i = 0; i < EQUIP_TUNING.bagSize + 6; i++) {
    const def = EQUIP_LIST[i % EQUIP_LIST.length]!;
    const it = rollItem(rng, d.nextUid++, RARITIES[i % RARITIES.length]!, def.id);
    it.level = 1 + (i % 7);
    d.items.push(it);
  }
  d.items.splice(3, 1);
  for (const c of CHAPTERS) for (const id of c.stages) d.stages[id] = { stars: STAGES[id]!.stars.map((_, i) => i !== 1), clears: 12, bestTicks: 41234 };
  for (const c of CHAPTERS) for (const m of c.milestones) d.milestones[`${c.id}:${m.stars}`] = true;
  for (const [id, n] of Object.entries(SIGILS)) d.sigils[id] = n.maxLevel;
  for (const e of CODEX_ENEMIES) d.codex.kills[e.id] = 1234;
  d.codex.kills["triệuHồi"] = 3;
  for (const m of MEMORY_LIST) d.codex.memories[m.id] = true;
  for (let i = 0; i < 12; i++) d.seen[`talk:npc${i}`] = true;
  d.seen["truyện-ngắn"] = true;
  d.gold = 123456789;
  d.crystal = 4321;
  d.shard = 9876;
  d.runs = 321;
  d.lootSeed = -1234567890;
  d.settings = { ...d.settings, lang: "en", quality: "low", cameraMotion: "reduced", brightness: 1.15, touchScale: 0.85, fpsCap: 30, vibration: false, sfxVolume: 0.37, warnColor: "yellow" };
  return healSave(JSON.parse(JSON.stringify(d)))!;
}

describe("mã lưu NST2", () => {
  it("không trùng mã băm trong từng nhóm id", () => {
    for (const cat of ID_CATS) {
      const t = idTable(cat);
      const ids = new Set(t.values());
      expect(t.size, cat).toBe(ids.size);
    }
    expect(idHash("")).not.toBe(0);
  });

  it("đóng gói rồi mở ra y hệt", async () => {
    const d = bigSave();
    expect(healSave(unpackSave(packSave(d)))).toEqual(d);
    const code = await encodeSaveCode(d);
    expect(/^NST2\.[A-Za-z0-9_-]+$/.test(code)).toBe(true);
    expect(healSave(await decodeSaveCode(code))).toEqual(d);
  });

  it("ngắn hơn nhiều so với mã cũ", async () => {
    const d = bigSave();
    const old = encodeExport(JSON.stringify(d)).length;
    const code = (await encodeSaveCode(d)).length;
    expect(code * 6).toBeLessThan(old);
    expect((await encodeSaveCode(newSave(3))).length).toBeLessThan(120);
  });

  it("vẫn nhập được mã cũ NST1", async () => {
    const d = bigSave();
    expect(healSave(await decodeSaveCode(` ${encodeExport(JSON.stringify(d))}\n`))).toEqual(d);
  });

  it("tìm thấy mã lẫn trong văn bản", async () => {
    const d = newSave(5);
    const code = await encodeSaveCode(d);
    expect(healSave(await decodeSaveCode(`Mã nè:\n${code}\ngửi từ điện thoại`))).toEqual(d);
  });

  it("base64url hai chiều", () => {
    for (let n = 0; n < 9; n++) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 97 + 13) & 0xff);
      expect(fromUrl64(toUrl64(b))).toEqual(b);
    }
    expect(fromUrl64("A")).toBeNull();
    expect(fromUrl64("A*B=")).toBeNull();
  });
});
