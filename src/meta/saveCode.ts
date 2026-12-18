import { CODEX_ENEMIES } from "../data/codex";
import { EQUIPS, EQUIP_SLOTS, RARITIES } from "../data/equipment";
import { MEMORIES } from "../data/memories";
import { STAT_KEYS } from "../data/metaStats";
import { SIGILS } from "../data/sigils";
import { STAGES } from "../data/stages";
import { decodeExport, utf8Decode, utf8Encode } from "./codec";
import { CAMERA_MOTION_SETTINGS } from "./types";
import type { SaveData } from "./types";

export const CODE_PREFIX = "NST2.";
const FLAG_DEFLATE = 1;
const UNKNOWN = "\u0000";
const URL64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const URL64_INDEX: Record<string, number> = {};
for (let i = 0; i < URL64.length; i++) URL64_INDEX[URL64.charAt(i)] = i;
URL64_INDEX["+"] = 62;
URL64_INDEX["/"] = 63;

type Cat = "equip" | "stat" | "slot" | "sigil" | "stage" | "enemy" | "memory" | "seen" | "quality" | "lang" | "motion";

const KNOWN: Record<Cat, () => readonly string[]> = {
  equip: () => Object.keys(EQUIPS),
  stat: () => STAT_KEYS,
  slot: () => EQUIP_SLOTS,
  sigil: () => Object.keys(SIGILS),
  stage: () => Object.keys(STAGES),
  enemy: () => CODEX_ENEMIES.map((e) => e.id),
  memory: () => Object.keys(MEMORIES),
  seen: () => [],
  quality: () => ["auto", "low", "mid", "high"],
  lang: () => ["vi", "en"],
  motion: () => CAMERA_MOTION_SETTINGS,
};

export function idHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  const v = (h ^ (h >>> 16)) & 0xffff;
  return v === 0 ? 0xffff : v;
}

const tables = new Map<Cat, Map<number, string>>();

export function idTable(cat: Cat): Map<number, string> {
  let t = tables.get(cat);
  if (!t) {
    t = new Map();
    for (const id of KNOWN[cat]()) if (!t.has(idHash(id))) t.set(idHash(id), id);
    tables.set(cat, t);
  }
  return t;
}

export const ID_CATS = Object.keys(KNOWN) as Cat[];

class Writer {
  readonly out: number[] = [];

  u8(n: number): void {
    this.out.push(n & 0xff);
  }

  uint(n: number): void {
    let v = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    while (v >= 0x80) {
      this.out.push((v % 0x80) | 0x80);
      v = Math.floor(v / 0x80);
    }
    this.out.push(v);
  }

  int(n: number): void {
    const v = Number.isFinite(n) ? Math.round(n) : 0;
    this.uint(v < 0 ? -v * 2 - 1 : v * 2);
  }

  str(s: string): void {
    const b = utf8Encode(s);
    this.uint(b.length);
    for (const x of b) this.out.push(x);
  }

  id(cat: Cat, s: string): void {
    const h = idHash(s);
    if (idTable(cat).get(h) === s) {
      this.u8(h >> 8);
      this.u8(h);
      return;
    }
    this.u8(0);
    this.u8(0);
    this.str(s);
  }

  pct(x: number): void {
    this.uint(Math.round(x * 100));
  }
}

class Reader {
  private i = 0;
  private readonly b: Uint8Array;

  constructor(b: Uint8Array) {
    this.b = b;
  }

  u8(): number {
    if (this.i >= this.b.length) throw new Error("eof");
    return this.b[this.i++]!;
  }

  uint(): number {
    let v = 0;
    let mul = 1;
    for (let k = 0; k < 8; k++) {
      const x = this.u8();
      v += (x & 0x7f) * mul;
      if ((x & 0x80) === 0) return v;
      mul *= 0x80;
    }
    throw new Error("varint");
  }

  int(): number {
    const u = this.uint();
    return u % 2 === 1 ? -(u + 1) / 2 : u / 2;
  }

  count(): number {
    const n = this.uint();
    if (n > this.b.length - this.i) throw new Error("count");
    return n;
  }

  str(): string {
    const n = this.count();
    const s = utf8Decode(Array.from(this.b.subarray(this.i, this.i + n)));
    this.i += n;
    if (s === null) throw new Error("utf8");
    return s;
  }

  id(cat: Cat): string {
    const h = (this.u8() << 8) | this.u8();
    if (h === 0) return this.str();
    return idTable(cat).get(h) ?? `${UNKNOWN}${h}`;
  }

  pct(): number {
    return this.uint() / 100;
  }

  done(): boolean {
    return this.i === this.b.length;
  }
}

export function packSave(d: SaveData): Uint8Array {
  const w = new Writer();
  w.uint(d.version);
  w.uint(d.gold);
  w.uint(d.crystal);
  w.uint(d.shard);
  w.uint(d.nextUid);
  w.int(d.lootSeed | 0);
  w.uint(d.runs);

  const s = d.settings;
  w.pct(s.sfxVolume);
  w.pct(s.musicVolume);
  w.id("quality", s.quality);
  w.id("lang", s.lang);
  w.u8((s.vibration ? 1 : 0) | (s.showStats ? 2 : 0) | (s.warnColor === "yellow" ? 4 : 0));
  w.uint(s.fpsCap);
  w.pct(s.touchScale);
  w.id("motion", s.cameraMotion);
  w.pct(s.brightness);

  w.uint(d.items.length);
  let prev = 0;
  for (const it of d.items) {
    w.int(it.uid - prev);
    prev = it.uid;
    w.id("equip", it.defId);
    w.uint(Math.max(0, RARITIES.indexOf(it.rarity)) * 8 + Math.min(7, it.subs.length));
    w.uint(it.level);
    for (const sub of it.subs.slice(0, 7)) {
      w.id("stat", sub.stat);
      w.int(sub.value * 100);
    }
  }

  const eq = EQUIP_SLOTS.filter((slot) => d.equipped[slot] != null);
  w.uint(eq.length);
  for (const slot of eq) {
    w.id("slot", slot);
    w.uint(d.equipped[slot] ?? 0);
  }

  const sig = Object.entries(d.sigils);
  w.uint(sig.length);
  for (const [id, lv] of sig) {
    w.id("sigil", id);
    w.uint(lv);
  }

  const st = Object.entries(d.stages);
  w.uint(st.length);
  for (const [id, rec] of st) {
    w.id("stage", id);
    let mask = 0;
    rec.stars.forEach((on, i) => {
      if (on && i < 30) mask += 2 ** i;
    });
    w.uint(Math.min(30, rec.stars.length));
    w.uint(mask);
    w.uint(rec.clears);
    w.uint(rec.bestTicks);
  }

  const ms: [number, number][] = [];
  for (const [k, v] of Object.entries(d.milestones)) {
    const m = /^(\d+):(\d+)$/.exec(k);
    if (v && m) ms.push([Number(m[1]), Number(m[2])]);
  }
  w.uint(ms.length);
  for (const [ch, stars] of ms) {
    w.uint(ch);
    w.uint(stars);
  }

  const kills = Object.entries(d.codex.kills);
  w.uint(kills.length);
  for (const [id, n] of kills) {
    w.id("enemy", id);
    w.uint(n);
  }
  const seenItems = Object.entries(d.codex.items);
  w.uint(seenItems.length);
  for (const [id, rank] of seenItems) {
    w.id("equip", id);
    w.uint(rank);
  }
  writeFlags(w, "memory", d.codex.memories);

  w.uint(d.chest.opened);
  w.uint(d.chest.sinceEpic);
  writeFlags(w, "seen", d.seen);
  const dp = Object.entries(d.depths).filter(([, v]) => v > 0);
  if (dp.length > 0) {
    w.uint(dp.length);
    for (const [id, v] of dp) {
      w.id("stage", id);
      w.uint(v);
    }
  }
  return Uint8Array.from(w.out);
}

function writeFlags(w: Writer, cat: Cat, flags: Record<string, boolean>): void {
  const on = Object.keys(flags).filter((k) => flags[k] === true);
  w.uint(on.length);
  for (const k of on) w.id(cat, k);
}

function readFlags(r: Reader, cat: Cat): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (let n = r.count(); n > 0; n--) out[r.id(cat)] = true;
  return out;
}

export function unpackSave(bytes: Uint8Array): Record<string, unknown> | null {
  try {
    const r = new Reader(bytes);
    const version = r.uint();
    const gold = r.uint();
    const crystal = r.uint();
    const shard = r.uint();
    const nextUid = r.uint();
    const lootSeed = r.int();
    const runs = r.uint();

    const settings = {
      sfxVolume: r.pct(),
      musicVolume: r.pct(),
      quality: r.id("quality"),
      lang: r.id("lang"),
      vibration: false,
      showStats: false,
      fpsCap: 0,
      touchScale: 1,
      cameraMotion: "auto",
      brightness: 1,
      warnColor: "red",
    };
    const flags = r.u8();
    settings.vibration = (flags & 1) !== 0;
    settings.showStats = (flags & 2) !== 0;
    settings.warnColor = (flags & 4) !== 0 ? "yellow" : "red";
    settings.fpsCap = r.uint();
    settings.touchScale = r.pct();
    settings.cameraMotion = r.id("motion");
    settings.brightness = r.pct();

    const items: unknown[] = [];
    let uid = 0;
    for (let n = r.count(); n > 0; n--) {
      uid += r.int();
      const defId = r.id("equip");
      const rs = r.uint();
      const level = r.uint();
      const subs: unknown[] = [];
      for (let k = rs % 8; k > 0; k--) subs.push({ stat: r.id("stat"), value: r.int() / 100 });
      items.push({ uid, defId, rarity: RARITIES[Math.floor(rs / 8)] ?? "", level, subs });
    }

    const equipped: Record<string, number> = {};
    for (let n = r.count(); n > 0; n--) equipped[r.id("slot")] = r.uint();

    const sigils: Record<string, number> = {};
    for (let n = r.count(); n > 0; n--) sigils[r.id("sigil")] = r.uint();

    const stages: Record<string, unknown> = {};
    for (let n = r.count(); n > 0; n--) {
      const id = r.id("stage");
      const count = r.uint();
      const mask = r.uint();
      const stars: boolean[] = [];
      for (let i = 0; i < Math.min(30, count); i++) stars.push(Math.floor(mask / 2 ** i) % 2 === 1);
      stages[id] = { stars, clears: r.uint(), bestTicks: r.uint() };
    }

    const milestones: Record<string, boolean> = {};
    for (let n = r.count(); n > 0; n--) milestones[`${r.uint()}:${r.uint()}`] = true;

    const kills: Record<string, number> = {};
    for (let n = r.count(); n > 0; n--) {
      const k = r.id("enemy");
      const v = r.uint();
      if (!k.startsWith(UNKNOWN)) kills[k] = v;
    }
    const codexItems: Record<string, number> = {};
    for (let n = r.count(); n > 0; n--) codexItems[r.id("equip")] = r.uint();
    const memories = readFlags(r, "memory");

    const chest = { opened: r.uint(), sinceEpic: r.uint() };
    const seen = readFlags(r, "seen");
    const depths: Record<string, number> = {};
    if (!r.done()) for (let n = r.count(); n > 0; n--) depths[r.id("stage")] = r.uint();
    if (!r.done()) return null;
    return {
      version, gold, crystal, shard, items, equipped, sigils, stages, depths, milestones, settings,
      nextUid, lootSeed, runs, codex: { kills, items: codexItems, memories }, chest, seen,
    };
  } catch {
    return null;
  }
}

export function toUrl64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += URL64.charAt((n >> 18) & 63) + URL64.charAt((n >> 12) & 63);
    if (b !== undefined) out += URL64.charAt((n >> 6) & 63);
    if (c !== undefined) out += URL64.charAt(n & 63);
  }
  return out;
}

export function fromUrl64(text: string): Uint8Array | null {
  const s = text.replace(/=+$/, "");
  if (s.length % 4 === 1) return null;
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s) {
    const v = URL64_INDEX[ch];
    if (v === undefined) return null;
    buf = ((buf << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

function canDeflate(): boolean {
  return typeof CompressionStream === "function" && typeof DecompressionStream === "function";
}

export async function encodeSaveCode(d: SaveData): Promise<string> {
  const raw = packSave(d);
  let body = raw;
  let flags = 0;
  if (canDeflate()) {
    try {
      const z = await pipe(raw, new CompressionStream("deflate-raw"));
      if (z.length < raw.length) {
        body = z;
        flags = FLAG_DEFLATE;
      }
    } catch {
    }
  }
  const out = new Uint8Array(body.length + 1);
  out[0] = flags;
  out.set(body, 1);
  return CODE_PREFIX + toUrl64(out);
}

const CODE_RE = /NST2\.[A-Za-z0-9_-]+/;

function legacy(text: string): unknown {
  const json = decodeExport(text);
  if (json === null) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export async function decodeSaveCode(text: string): Promise<unknown> {
  if (typeof text !== "string") return null;
  if (text.trim().startsWith("NST1.")) return legacy(text);
  const m = CODE_RE.exec(text);
  if (!m) return null;
  const bytes = fromUrl64(m[0].slice(CODE_PREFIX.length));
  if (!bytes || bytes.length < 2) return null;
  const flags = bytes[0]!;
  let payload = bytes.subarray(1);
  if (flags & ~FLAG_DEFLATE) return null;
  if (flags & FLAG_DEFLATE) {
    if (!canDeflate()) return null;
    try {
      payload = await pipe(payload, new DecompressionStream("deflate-raw"));
    } catch {
      return null;
    }
  }
  return unpackSave(payload);
}
