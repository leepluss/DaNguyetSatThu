import { getChapter } from "../data/chapters";
import { EQUIPS, RARITY } from "../data/equipment";
import type { EquipSlot, ItemInstance } from "../data/equipment";
import { sheetPower, sheetToBonus } from "../data/metaStats";
import type { MetaBonus, StatSheet } from "../data/metaStats";
import { SIGILS } from "../data/sigils";
import { Rng } from "../sim/core/rng";
import type { RunStats } from "../sim/run/runState";
import { chestCost, openChest } from "./chest";
import { itemSheet, salvageGold, upgradeCostAt } from "./items";
import { applyRun, grantItem } from "./loot";
import * as P from "./progress";
import { clampBrightness, clampTouchScale, freshSeed, healSave, newSave } from "./save";
import { decodeSaveCode, encodeSaveCode } from "./saveCode";
import type { ChestResult, MetaApi, MetaResult,RunLoot, SaveData, SaveStorage, Settings, StageRecord } from "./types";

export interface MetaOptions {
  saveDelayMs?: number;
  seed?: number;
}

const OK: MetaResult = { ok: true };
const fail = (reason: Exclude<MetaResult, { ok: true }>["reason"]): MetaResult => ({ ok: false, reason });

function warn(msg: string, err: unknown): void {
  try {
    console.warn(`[meta] ${msg}`, err);
  } catch {
  }
}

export class MetaStore implements MetaApi {
  private d: SaveData;
  private readonly storage: SaveStorage;
  private readonly listeners = new Set<() => void>();
  private readonly delay: number;
  private readonly seed: number | undefined;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private writing: Promise<void> = Promise.resolve();

  constructor(data: SaveData, storage: SaveStorage, opts: MetaOptions = {}) {
    this.d = data;
    this.storage = storage;
    this.delay = opts.saveDelayMs ?? 400;
    this.seed = opts.seed;
  }

  get data(): Readonly<SaveData> {
    return this.d;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private changed(): void {
    for (const fn of [...this.listeners]) {
      try {
        fn();
      } catch (e) {
        warn("onChange lỗi", e);
      }
    }
    this.scheduleSave();
  }

  private scheduleSave(): void {
    if (this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.delay);
  }

  flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    let text: string;
    try {
      text = JSON.stringify(this.d);
    } catch (e) {
      warn("không tuần tự hóa được file lưu", e);
      return this.writing;
    }
    this.writing = this.writing.then(async () => {
      try {
        await this.storage.save(text);
      } catch (e) {
        warn("ghi file lưu lỗi", e);
      }
    });
    return this.writing;
  }

  sheet(): StatSheet {
    return P.totalSheet(this.d);
  }

  bonus(): MetaBonus {
    return sheetToBonus(this.sheet());
  }

  power(): number {
    return sheetPower(this.sheet());
  }

  itemSheet(item: ItemInstance, level?: number): StatSheet {
    return itemSheet(item, level ?? item.level);
  }

  getItem(uid: number): ItemInstance | undefined {
    return P.findItem(this.d, uid);
  }

  isEquipped(uid: number): boolean {
    return P.isEquipped(this.d, uid);
  }

  equip(uid: number): MetaResult {
    const it = P.findItem(this.d, uid);
    const def = it ? EQUIPS[it.defId] : undefined;
    if (!it || !def) return fail("notFound");
    if (this.d.equipped[def.slot] === uid) return OK;
    this.d.equipped[def.slot] = uid;
    this.changed();
    return OK;
  }

  unequip(slot: EquipSlot): MetaResult {
    if (!Object.hasOwn(this.d.equipped, slot) || this.d.equipped[slot] === null) return fail("notFound");
    this.d.equipped[slot] = null;
    this.changed();
    return OK;
  }

  upgradeCost(uid: number): number {
    const it = P.findItem(this.d, uid);
    return it ? upgradeCostAt(it.rarity, it.level) : 0;
  }

  upgradeItem(uid: number): MetaResult {
    const it = P.findItem(this.d, uid);
    if (!it) return fail("notFound");
    if (it.level >= RARITY[it.rarity].maxLevel) return fail("maxLevel");
    const cost = upgradeCostAt(it.rarity, it.level);
    if (this.d.gold < cost) return fail("notEnoughGold");
    this.d.gold -= cost;
    it.level++;
    this.changed();
    return OK;
  }

  salvageValue(uid: number): number {
    const it = P.findItem(this.d, uid);
    return it ? salvageGold(it) : 0;
  }

  salvageItem(uid: number): MetaResult {
    const idx = this.d.items.findIndex((i) => i.uid === uid);
    const it = this.d.items[idx];
    if (!it) return fail("notFound");
    if (P.isEquipped(this.d, uid)) return fail("equipped");
    this.d.gold += salvageGold(it);
    this.d.items.splice(idx, 1);
    this.changed();
    return OK;
  }

  sigilLevel(id: string): number {
    return P.sigilLevel(this.d, id);
  }

  sigilUnlocked(id: string): boolean {
    return P.sigilUnlocked(this.d, id);
  }

  sigilCost(id: string): number {
    return P.sigilCost(this.d, id);
  }

  upgradeSigil(id: string): MetaResult {
    const node = SIGILS[id];
    if (!node) return fail("notFound");
    if (!P.sigilUnlocked(this.d, id)) return fail("locked");
    const lv = P.sigilLevel(this.d, id);
    if (lv >= node.maxLevel) return fail("maxLevel");
    const cost = P.sigilCost(this.d, id);
    if (this.d.shard < cost) return fail("notEnoughShard");
    this.d.shard -= cost;
    this.d.sigils[id] = lv + 1;
    this.changed();
    return OK;
  }

  stageUnlocked(stageId: string): boolean {
    return P.stageUnlocked(this.d, stageId);
  }

  stageRecord(stageId: string): StageRecord | undefined {
    return this.d.stages[stageId];
  }

  chapterStars(chapterId: number): number {
    return P.chapterStars(this.d, chapterId);
  }

  milestoneClaimed(chapterId: number, stars: number): boolean {
    return this.d.milestones[P.milestoneKey(chapterId, stars)] === true;
  }

  claimMilestone(chapterId: number, stars: number): MetaResult {
    const ms = getChapter(chapterId)?.milestones.find((m) => m.stars === stars);
    if (!ms) return fail("notFound");
    if (this.milestoneClaimed(chapterId, stars)) return fail("alreadyClaimed");
    if (P.chapterStars(this.d, chapterId) < stars) return fail("notReached");
    this.d.gold += ms.gold;
    this.d.crystal += ms.crystal;
    this.d.shard += ms.shard;
    if (ms.item) {
      const rng = new Rng(this.d.lootSeed);
      grantItem(this.d, rng, ms.item, false);
      this.d.lootSeed = rng.getState();
    }
    this.d.milestones[P.milestoneKey(chapterId, stars)] = true;
    this.changed();
    return OK;
  }

  applyRunResult(stageId: string, victory: boolean, stars: readonly boolean[], stats: RunStats, depth = 0): RunLoot {
    const loot = applyRun(this.d, stageId, victory, stars, stats, this.bonus().goldMul, depth);
    this.changed();
    return loot;
  }

  depthCleared(stageId: string): number {
    return P.depthCleared(this.d, stageId);
  }

  depthUnlocked(stageId: string): number {
    return P.depthUnlocked(this.d, stageId);
  }

  depthOpen(): boolean {
    return P.depthOpen(this.d);
  }

  chestCost(chestId: string, count: number): number {
    return chestCost(chestId, count);
  }

  openChest(chestId: string, count: number): ChestResult {
    const res = openChest(this.d, chestId, count);
    if (res.ok) this.changed();
    return res;
  }

  enemyKills(archetype: string): number {
    return P.enemyKills(this.d, archetype);
  }

  itemSeen(defId: string): number {
    return P.itemSeen(this.d, defId);
  }

  memoryUnlocked(id: string): boolean {
    return P.memoryUnlocked(this.d, id);
  }

  seen(id: string): boolean {
    return Object.hasOwn(this.d.seen, id) && this.d.seen[id] === true;
  }

  markSeen(id: string): void {
    if (typeof id !== "string" || id.length === 0 || this.seen(id)) return;
    this.d.seen[id] = true;
    this.changed();
  }

  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    let v: Settings[K] = value;
    if (key === "sfxVolume" || key === "musicVolume") {
      const n = typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null;
      if (n === null) return;
      v = n as Settings[K];
    }
    if (key === "touchScale" || key === "brightness") {
      const n = key === "touchScale" ? clampTouchScale(value) : clampBrightness(value);
      if (n === null) return;
      v = n as Settings[K];
    }
    if (this.d.settings[key] === v) return;
    this.d.settings[key] = v;
    this.changed();
  }

  exportString(): Promise<string> {
    return encodeSaveCode(this.d);
  }

  async importString(text: string): Promise<MetaResult> {
    const data = healSave(await decodeSaveCode(text));
    if (!data) return fail("badData");
    this.d = data;
    this.changed();
    return OK;
  }

  resetAll(): void {
    this.d = newSave(this.seed ?? freshSeed());
    this.changed();
  }
}
