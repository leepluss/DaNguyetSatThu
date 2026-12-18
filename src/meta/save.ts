import { CHAPTERS, ECONOMY } from "../data/chapters";
import { normDepth } from "../data/depth";
import { EQUIPS, EQUIP_SLOTS, RARITIES, RARITY, STARTER_ITEMS } from "../data/equipment";
import type { EquipSlot, ItemInstance, Rarity } from "../data/equipment";
import { MEMORIES } from "../data/memories";
import { STAT_KEYS } from "../data/metaStats";
import type { StatKey } from "../data/metaStats";
import { SIGILS } from "../data/sigils";
import { STAGES } from "../data/stages";
import { Rng } from "../sim/core/rng";
import { rollItem } from "./items";
import {
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  BRIGHTNESS_STEP,
  CAMERA_MOTION_SETTINGS,
  SAVE_VERSION,
  TOUCH_SCALE_MAX,
  TOUCH_SCALE_MIN,
  TOUCH_SCALE_STEP,
  WARN_COLOR_SETTINGS,
} from "./types";
import type { CameraMotionSetting, ChestData, CodexData, Lang, QualitySetting, SaveData, Settings, StageRecord, WarnColor } from "./types";

export function defaultSettings(): Settings {
  return {
    sfxVolume: 0.8, musicVolume: 0.6, quality: "auto", lang: "vi", vibration: true, showStats: true, fpsCap: 0, touchScale: 1,
    cameraMotion: "auto", brightness: 1, warnColor: "red",
  };
}

function clampStepped(x: unknown, min: number, max: number, step: number): number | null {
  if (typeof x !== "number" || !Number.isFinite(x)) return null;
  const k = Math.min(max, Math.max(min, x));
  const steps = Math.round(1 / step);
  return Math.round(k * steps) / steps;
}

export function clampTouchScale(x: unknown): number | null {
  return clampStepped(x, TOUCH_SCALE_MIN, TOUCH_SCALE_MAX, TOUCH_SCALE_STEP);
}

export function clampBrightness(x: unknown): number | null {
  return clampStepped(x, BRIGHTNESS_MIN, BRIGHTNESS_MAX, BRIGHTNESS_STEP);
}

function emptyEquipped(): Record<EquipSlot, number | null> {
  const e = {} as Record<EquipSlot, number | null>;
  for (const s of EQUIP_SLOTS) e[s] = null;
  return e;
}

export function freshSeed(): number {
  return (Date.now() * 2654435761) | 0;
}

export function newSave(seed: number): SaveData {
  const rng = new Rng(seed);
  const data: SaveData = {
    version: SAVE_VERSION,
    gold: ECONOMY.startGold,
    crystal: 0,
    shard: ECONOMY.startShard,
    items: [],
    equipped: emptyEquipped(),
    sigils: {},
    stages: {},
    depths: {},
    milestones: {},
    settings: defaultSettings(),
    nextUid: 1,
    lootSeed: 0,
    runs: 0,
    codex: emptyCodex(),
    chest: emptyChest(),
    seen: {},
  };
  for (const s of STARTER_ITEMS) {
    const def = EQUIPS[s.defId];
    if (!def) continue;
    const item = rollItem(rng, data.nextUid++, s.rarity, s.defId);
    data.items.push(item);
    noteItem(data.codex, item);
    if (data.equipped[def.slot] === null) data.equipped[def.slot] = item.uid;
  }
  data.lootSeed = rng.getState();
  return data;
}

export function emptyCodex(): CodexData {
  return { kills: {}, items: {}, memories: {} };
}

export function emptyChest(): ChestData {
  return { opened: 0, sinceEpic: 0 };
}

export function noteItem(codex: CodexData, item: Pick<ItemInstance, "defId" | "rarity">): void {
  const rank = RARITIES.indexOf(item.rarity);
  if (rank < 0 || !EQUIPS[item.defId]) return;
  const prev = codex.items[item.defId];
  if (prev === undefined || rank > prev) codex.items[item.defId] = rank;
}

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

const MIGRATIONS: Record<number, Migration> = {
  1: (raw) => ({ ...raw, codex: emptyCodex(), chest: emptyChest(), seen: {} }),
};

export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let cur = raw;
  let v = typeof cur.version === "number" ? Math.floor(cur.version) : SAVE_VERSION;
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (step) cur = step(cur);
    v++;
    cur = { ...cur, version: v };
  }
  return cur;
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function nonNegInt(x: unknown, fallback: number): number {
  return typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.floor(x) : fallback;
}

function unit(x: unknown, fallback: number): number {
  return typeof x === "number" && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : fallback;
}

function healSettings(x: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(x)) return d;
  const quality: QualitySetting[] = ["auto", "low", "mid", "high"];
  const langs: Lang[] = ["vi", "en"];
  return {
    sfxVolume: unit(x.sfxVolume, d.sfxVolume),
    musicVolume: unit(x.musicVolume, d.musicVolume),
    quality: quality.includes(x.quality as QualitySetting) ? (x.quality as QualitySetting) : d.quality,
    lang: langs.includes(x.lang as Lang) ? (x.lang as Lang) : d.lang,
    vibration: typeof x.vibration === "boolean" ? x.vibration : d.vibration,
    showStats: typeof x.showStats === "boolean" ? x.showStats : d.showStats,
    fpsCap: x.fpsCap === 30 || x.fpsCap === 60 || x.fpsCap === 0 ? x.fpsCap : d.fpsCap,
    touchScale: clampTouchScale(x.touchScale) ?? d.touchScale,
    cameraMotion: CAMERA_MOTION_SETTINGS.includes(x.cameraMotion as CameraMotionSetting)
      ? (x.cameraMotion as CameraMotionSetting)
      : d.cameraMotion,
    brightness: clampBrightness(x.brightness) ?? d.brightness,
    warnColor: WARN_COLOR_SETTINGS.includes(x.warnColor as WarnColor) ? (x.warnColor as WarnColor) : d.warnColor,
  };
}

function healItem(x: unknown): ItemInstance | null {
  if (!isObj(x)) return null;
  const uid = x.uid;
  if (typeof uid !== "number" || !Number.isInteger(uid) || uid <= 0) return null;
  if (typeof x.defId !== "string" || !EQUIPS[x.defId]) return null;
  if (typeof x.rarity !== "string" || !Object.hasOwn(RARITY, x.rarity)) return null;
  const rarity = x.rarity as Rarity;
  const r = RARITY[rarity];
  const lvRaw = typeof x.level === "number" && Number.isFinite(x.level) ? Math.floor(x.level) : 1;
  const level = Math.max(1, Math.min(r.maxLevel, lvRaw));
  const subs: { stat: StatKey; value: number }[] = [];
  if (Array.isArray(x.subs)) {
    for (const s of x.subs) {
      if (subs.length >= r.subCount) break;
      if (!isObj(s)) continue;
      const stat = s.stat as StatKey;
      if (!STAT_KEYS.includes(stat) || subs.some((o) => o.stat === stat)) continue;
      if (typeof s.value !== "number" || !Number.isFinite(s.value)) continue;
      subs.push({ stat, value: s.value });
    }
  }
  return { uid, defId: x.defId, rarity, level, subs };
}

function healStageRecord(x: unknown, starCount: number): StageRecord | null {
  if (!isObj(x)) return null;
  const stars: boolean[] = [];
  const src = Array.isArray(x.stars) ? x.stars : [];
  for (let i = 0; i < starCount; i++) stars.push(src[i] === true);
  return { stars, clears: nonNegInt(x.clears, 0), bestTicks: nonNegInt(x.bestTicks, 0) };
}

function validMilestoneKey(key: string): boolean {
  const m = /^(\d+):(\d+)$/.exec(key);
  if (!m) return false;
  const ch = CHAPTERS.find((c) => c.id === Number(m[1]));
  return !!ch && ch.milestones.some((ms) => ms.stars === Number(m[2]));
}

export function healSave(input: unknown): SaveData | null {
  if (!isObj(input) || typeof input.version !== "number" || !Number.isFinite(input.version)) return null;
  const x = migrate(input);

  const items: ItemInstance[] = [];
  const seen = new Set<number>();
  if (Array.isArray(x.items)) {
    for (const raw of x.items) {
      const it = healItem(raw);
      if (!it || seen.has(it.uid)) continue;
      seen.add(it.uid);
      items.push(it);
    }
  }

  const equipped = emptyEquipped();
  const eqRaw = isObj(x.equipped) ? x.equipped : {};
  for (const slot of EQUIP_SLOTS) {
    const uid = eqRaw[slot];
    const it = typeof uid === "number" ? items.find((i) => i.uid === uid) : undefined;
    if (it && EQUIPS[it.defId]?.slot === slot) equipped[slot] = it.uid;
  }

  const sigils: Record<string, number> = {};
  if (isObj(x.sigils)) {
    for (const [id, lv] of Object.entries(x.sigils)) {
      const node = SIGILS[id];
      if (!node) continue;
      const v = Math.min(node.maxLevel, nonNegInt(lv, 0));
      if (v > 0) sigils[id] = v;
    }
  }

  const stages: Record<string, StageRecord> = {};
  if (isObj(x.stages)) {
    for (const [id, rec] of Object.entries(x.stages)) {
      const st = STAGES[id];
      if (!st) continue;
      const r = healStageRecord(rec, st.stars.length);
      if (r) stages[id] = r;
    }
  }

  const depths: Record<string, number> = {};
  if (isObj(x.depths)) {
    for (const [id, v] of Object.entries(x.depths)) {
      const n = normDepth(v);
      if (STAGES[id] && n > 0 && (stages[id]?.clears ?? 0) > 0) depths[id] = n;
    }
  }

  const milestones: Record<string, boolean> = {};
  if (isObj(x.milestones)) {
    for (const [k, v] of Object.entries(x.milestones)) {
      if (v === true && validMilestoneKey(k)) milestones[k] = true;
    }
  }

  let maxUid = 0;
  for (const it of items) maxUid = Math.max(maxUid, it.uid);
  const nextUid = Math.max(maxUid + 1, nonNegInt(x.nextUid, 1), 1);
  const lootSeed =
    typeof x.lootSeed === "number" && Number.isFinite(x.lootSeed) ? x.lootSeed | 0 : (nextUid * 2654435761) | 0;

  const codex = healCodex(x.codex);
  for (const it of items) noteItem(codex, it);

  return {
    version: SAVE_VERSION,
    gold: nonNegInt(x.gold, 0),
    crystal: nonNegInt(x.crystal, 0),
    shard: nonNegInt(x.shard, 0),
    items,
    equipped,
    sigils,
    stages,
    depths,
    milestones,
    settings: healSettings(x.settings),
    nextUid,
    lootSeed,
    runs: nonNegInt(x.runs, 0),
    codex,
    chest: healChest(x.chest),
    seen: healFlags(x.seen, () => true),
  };
}

function healFlags(x: unknown, keep: (key: string) => boolean): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (!isObj(x)) return out;
  for (const [k, v] of Object.entries(x)) if (v === true && keep(k)) out[k] = true;
  return out;
}

function healCodex(x: unknown): CodexData {
  const c = emptyCodex();
  if (!isObj(x)) return c;
  if (isObj(x.kills)) {
    for (const [k, v] of Object.entries(x.kills)) {
      const n = nonNegInt(v, 0);
      if (n > 0) c.kills[k] = n;
    }
  }
  if (isObj(x.items)) {
    for (const [k, v] of Object.entries(x.items)) {
      if (!EQUIPS[k] || typeof v !== "number" || !Number.isFinite(v)) continue;
      c.items[k] = Math.max(0, Math.min(RARITIES.length - 1, Math.floor(v)));
    }
  }
  c.memories = healFlags(x.memories, (k) => Object.hasOwn(MEMORIES, k));
  return c;
}

function healChest(x: unknown): ChestData {
  if (!isObj(x)) return emptyChest();
  return { opened: nonNegInt(x.opened, 0), sinceEpic: nonNegInt(x.sinceEpic, 0) };
}

export function parseSave(text: string | null | undefined): SaveData | null {
  if (typeof text !== "string" || text.length === 0) return null;
  try {
    return healSave(JSON.parse(text));
  } catch {
    return null;
  }
}
