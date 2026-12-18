import "./result.css";
import "./resultFx.css";
import "./resultLayout.css";
import { playUi } from "../audio/index";
import { preloadArt, itemArtHtml } from "./camp/art";
import { stageById } from "../data/stages";
import { DEPTH_MAX, finalStageId } from "../data/depth";
import "./depthStrings";
import type { ItemInstance, Rarity } from "../data/equipment";
import type { RunLoot } from "../meta/types";
import type { RunPlayerState, RunStats } from "../sim/run/runState";
import { CAMP_ICONS, SLOT_ICONS } from "./camp/campIcons";
import { registerStrings, t } from "./i18n";
import { CODEX_ENEMY } from "../data/codex";
import { resultKeyParams } from "./keyLabels";
import { GLYPH } from "./icons";
import {
  AURA_HOST,
  EASE_OUT,
  JUICE_COLORS,
  Sequence,
  auraHtml,
  burstAt,
  countUp,
  flashScreen,
  fxReveal,
  fxStamp,
  hasAura,
  inkSplatSvg,
  popIn,
  reducedMotion,
  ringAt,
  riseIn,
  shake,
  slam,
} from "./juice";
import { fellHtml } from "./lastHit";
import type { FellBy } from "./lastHit";
import { createMemoryReader } from "./story/memoryReader";
import type { MemoryReader } from "./story/memoryReader";
import { codexImageUrl, enemyLabel, heroAvatarUrl, memoryById, memoryTitle } from "./storyText";

const FOE_ROWS = 3;
const FOE_FACE: Readonly<Record<string, readonly [number, number]>> = {
  bloater: [0.5, 0.3],
  boss: [0.55, 0.3],
  boss2: [0.5, 0.48],
  boss3: [0.45, 0.4],
  charger: [0.45, 0.5],
  crawler: [0.6, 0.45],
  drowned: [0.5, 0.48],
  elite: [0.5, 0.36],
  elite2: [0.45, 0.45],
  elite3: [0.5, 0.42],
  geomancer: [0.4, 0.5],
  golem: [0.5, 0.36],
  harpooner: [0.5, 0.36],
  leaper: [0.6, 0.4],
  shardling: [0.55, 0.3],
  shieldGuard: [0.45, 0.4],
  shooter: [0.5, 0.45],
  spore: [0.5, 0.42],
  swarm: [0.45, 0.36],
  tidecaller: [0.55, 0.5],
};
const CHECK_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true">${GLYPH.check}</svg>`;

registerStrings("vi", {
  "result.timeUsed": "Tổng thời gian đã dùng:",
  "result.grade": "Xếp hạng",
  "result.foes": "Kẻ địch đã hạ",
  "result.foeKills": "HẠ",
  "result.empty": "TRỐNG",
  "result.data": "Dữ liệu chiến đấu",
  "result.exit": "Thoát",
  "result.againLong": "Lại lần nữa",
  "result.close": "Đóng",
  "result.rooms": "Phòng đã qua",
  "result.boonShort": "ân thưởng",
  "result.takenNow": "Đã mất {n} máu",
});

registerStrings("en", {
  "result.timeUsed": "Total time used:",
  "result.grade": "Rank",
  "result.foes": "Enemies defeated",
  "result.foeKills": "KILLS",
  "result.empty": "EMPTY",
  "result.data": "Battle data",
  "result.exit": "Exit",
  "result.againLong": "Play again",
  "result.close": "Close",
  "result.rooms": "Rooms cleared",
  "result.boonShort": "boons",
  "result.takenNow": "Lost {n} HP",
});
import {
  compactNumber,
  escapeHtml,
  formatTicks,
  getRewardDef,
  groupNumber,
  rewardName,
  itemName,
  itemSlot,
  rarityName,
  rewardIconHtml,
  slotName,
  stageName,
  starText,
} from "./runText";

export interface ResultData {
  victory: boolean;
  stars: readonly boolean[];
  stats: RunStats;
  stageId: string;
  roomIndex: number;
  roomTotal: number;
  player: RunPlayerState | null;
  fell?: FellBy | null;
}

export interface ResultActions {
  restart(): void;
  toCamp(): void;
  loot(): RunLoot | null;
  canRestart?(): boolean;
}

export class ResultScreen {
  private readonly root: HTMLDivElement;
  private readonly box: HTMLElement;
  private shown = false;
  private fired = false;
  private data: ResultData | null = null;
  private loot: RunLoot | null = null;
  private picked = 0;
  private dataOpen = false;

  private readonly actions: ResultActions;
  private readonly reader: MemoryReader;
  private readonly seq = new Sequence();
  private stops: (() => void)[] = [];
  private counts: { to: number; fmt: (v: number) => string }[] = [];

  constructor(parent: HTMLElement, actions: ResultActions) {
    this.actions = actions;
    this.root = document.createElement("div");
    this.root.className = "nst-result";
    this.box = document.createElement("div");
    this.box.className = "nst-result-box nst-rs";
    this.root.appendChild(this.box);
    this.root.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.root.addEventListener("click", (e) => {
      e.stopPropagation();
      const el = e.target as HTMLElement;
      const mem = el.closest<HTMLElement>("[data-mem]");
      if (mem?.dataset.mem) {
        this.reader.show(mem.dataset.mem);
        return;
      }
      const item = el.closest<HTMLElement>("[data-item]");
      if (item) {
        this.pick(Number(item.dataset.item));
        return;
      }
      if (this.dataOpen && el.classList.contains("nst-rs-data")) {
        this.setData(false);
        return;
      }
      const btn = el.closest<HTMLElement>("[data-act]");
      if (btn?.dataset.act === "data") this.setData(true);
      else if (btn?.dataset.act === "dataClose") this.setData(false);
      else if (btn?.dataset.act === "camp") this.fire("camp");
      else if (btn?.dataset.act === "again") this.fire("again");
    });
    window.addEventListener("keydown", this.onKey, { capture: true });
    parent.appendChild(this.root);
    this.reader = createMemoryReader(parent);
    preloadArt();
  }

  get visible(): boolean {
    return this.shown;
  }

  show(d: ResultData): void {
    this.stopIntro();
    this.data = d;
    this.loot = this.actions.loot();
    this.picked = 0;
    this.dataOpen = false;
    this.render();
    this.root.classList.toggle("victory", d.victory);
    this.root.classList.toggle("defeat", !d.victory);
    this.fired = false;
    const first = !this.shown;
    if (!this.shown) {
      this.shown = true;
      this.root.classList.add("on");
    }
    (this.box.querySelector(".nst-rs-acts .nst-btn:not(.ghost)") as HTMLElement | null)?.focus({ preventScroll: true });
    if (first) this.intro(d.victory);
  }

  relang(): void {
    if (!this.shown || !this.data) return;
    this.stopIntro();
    this.render();
  }

  hide(): void {
    if (!this.shown) return;
    this.stopIntro();
    this.shown = false;
    this.reader.hide();
    this.root.classList.remove("on");
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }

  dispose(): void {
    this.stopIntro();
    window.removeEventListener("keydown", this.onKey, { capture: true });
    this.reader.dispose();
    this.root.remove();
  }

  private grade(d: ResultData): string {
    if (d.victory) {
      const n = d.stars.filter(Boolean).length;
      return n >= 3 ? "S" : n === 2 ? "A" : "B";
    }
    return d.roomTotal > 0 && d.roomIndex >= d.roomTotal - 1 ? "C" : "D";
  }

  private render(): void {
    const d = this.data;
    if (!d) return;
    const stage = stageById(d.stageId);
    const s = d.stats;
    const loot = this.loot;
    const depth = loot?.depth ?? 0;
    const grade = this.grade(d);
    this.counts = [];
    const count = (to: number, fmt: (v: number) => string): string => {
      this.counts.push({ to, fmt });
      return `<b data-c="${this.counts.length - 1}">${fmt(to)}</b>`;
    };
    const int = (v: number): string => groupNumber(Math.round(v));

    const conds = stage?.stars ?? [];
    let goals = "";
    for (let i = 0; i < Math.max(conds.length, 1); i++) {
      const c = conds[i];
      const on = d.stars[i] === true;
      const fresh = on && loot?.newStars.includes(i) === true;
      let extra = "";
      if (c?.kind === "damageTaken") extra = `<small>${escapeHtml(t("result.takenNow", { n: groupNumber(Math.round(s.damageTaken)) }))}</small>`;
      goals += `<li class="nst-star${on ? " on" : ""}${fresh ? " new" : ""}" style="--i:${i}"><i>${on ? CHECK_SVG : ""}</i><span>${c ? escapeHtml(starText(c)) : ""}${extra}</span>${
        fresh ? `<em class="nst-star-new">${t("result.newStar")}</em>` : ""
      }<b>${on ? 1 : 0}/1</b></li>`;
    }

    const kills = Object.entries(s.killsBy ?? {})
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, FOE_ROWS);
    let foes = "";
    for (let i = 0; i < FOE_ROWS; i++) {
      const k = kills[i];
      if (!k) {
        foes += `<div class="nst-rs-foe empty"><span>${t("result.empty")}</span></div>`;
        continue;
      }
      const [arch, n] = k;
      const rank = CODEX_ENEMY[arch]?.rank ?? "normal";
      const [fx, fy] = FOE_FACE[arch] ?? [0.5, 0.4];
      foes += `<div class="nst-rs-foe r-${rank}"><span class="nst-rs-foen"><b>${groupNumber(n)}</b><small>${t("result.foeKills")}</small></span>
        <span class="nst-rs-foeart" style="--fx:${fx};--fy:${fy}"><img src="${codexImageUrl(arch)}" alt="" draggable="false" decoding="async" onerror="this.remove()"></span>
        <span class="nst-rs-foename">${escapeHtml(enemyLabel(arch))}</span></div>`;
    }

    const order = d.player?.order ?? [];
    let boons = "";
    for (const id of order.slice(0, 16)) {
      const def = getRewardDef(id);
      const lv = d.player?.rewards[id] ?? 1;
      const label = `${rewardName(def, id)}${def && !def.instant ? ` · ${t("result.boonLv", { n: lv })}` : ""}`;
      boons += `<span class="nst-result-rw" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}">${rewardIconHtml(id, "xs")}</span>`;
    }

    const again = this.canRestart();
    const keysKey = !again ? "result.keysCamp" : d.victory ? "result.keys" : "result.keysRetry";
    const stageLine = `${escapeHtml(stageName(d.stageId))}${depth > 0 ? ` <em class="nst-result-depth">${escapeHtml(t("depth.result", { n: depth }))}</em>` : ""}`;
    let html = `<header class="nst-rs-top"><div class="nst-result-stage">${stageLine}</div>
      <div class="nst-result-title">${t(d.victory ? "result.victory" : "result.defeat")}</div></header>
      <div class="nst-rs-main">
        <section class="nst-rs-panel nst-rs-left">
          <div class="nst-rs-hero"><span class="nst-rs-ava"><img src="${heroAvatarUrl()}" alt="" draggable="false" decoding="async" onerror="this.remove()"></span>
            <span class="nst-rs-heroname"><b>${escapeHtml(t("camp.hero"))}</b><small>${t("result.reached", { n: Math.min(d.roomIndex + 1, d.roomTotal), total: d.roomTotal })}</small></span>
            <span class="nst-rs-herobn"><b>${order.length}</b><small>${t("result.boonShort")}</small></span></div>
          <div class="nst-rs-time"><span>${t("result.timeUsed")}</span>${count(s.ticks, (v) => formatTicks(Math.round(v)))}</div>
          <ul class="nst-rs-goals">${goals}</ul>
          <div class="nst-rs-scores">
            <div class="nst-stat"><span>${t("result.kills")}</span>${count(s.kills, int)}</div>
            <div class="nst-stat"><span>${t("result.combo")}</span>${count(s.maxCombo, int)}</div>
            <div class="nst-stat"><span>${t("result.damage")}</span>${count(s.damageDealt, (v) => compactNumber(Math.round(v)))}</div>
          </div>
        </section>
        <section class="nst-rs-center">
          ${d.victory ? `<i class="nst-result-rays" aria-hidden="true"></i>` : ""}
          <div class="nst-result-ink" aria-hidden="true">${inkSplatSvg(d.victory ? 21 : 5, { spikes: 8, drops: 12, stretch: 1.4 })}</div>
          <div class="nst-rs-grade g-${grade}" aria-label="${escapeHtml(t("result.grade"))} ${grade}"><span>${grade}</span></div>
          <div class="nst-rs-gradecap">${t("result.grade")}</div>
          ${d.victory ? "" : fellHtml(d.fell ?? null)}
          ${boons ? `<div class="nst-result-rewards">${boons}</div>` : ""}
        </section>
        <section class="nst-rs-panel nst-rs-right">
          <div class="nst-rs-ptitle">${t("result.loot")}</div>
          ${loot ? this.lootHtml(loot) : `<div class="nst-loot nst-camp-theme"><div class="nst-loot-row"><span class="nst-loot-none">${t("result.nothing")}</span></div></div>`}
          <div class="nst-rs-ptitle">${t("result.foes")}</div>
          <div class="nst-rs-foes">${foes}</div>
        </section>
      </div>
      <footer class="nst-rs-bar nst-result-actions">
        <button class="nst-btn ghost nst-rs-databtn" type="button" data-act="data">${t("result.data")}</button>
        <span class="nst-modal-key">${again ? t(keysKey, resultKeyParams()) : t("coop.hostRestart")}</span>
        <span class="nst-rs-acts">
          ${again ? `<button class="nst-btn${d.victory ? " ghost" : ""}" type="button" data-act="again">${t("result.againLong")}</button>` : ""}
          <button class="nst-btn${d.victory || !again ? "" : " ghost"}" type="button" data-act="camp">${t("result.exit")}</button>
        </span>
      </footer>
      <div class="nst-rs-data" role="dialog" aria-modal="true">
        <div class="nst-rs-databox">
          <div class="nst-rs-datahead"><b>${t("result.data")}</b><button type="button" class="nst-btn ghost" data-act="dataClose">${t("result.close")}</button></div>
          <div class="nst-stats">
            <div class="nst-stat"><b>${formatTicks(s.ticks)}</b><span>${t("result.time")}</span></div>
            <div class="nst-stat"><b>${int(s.kills)}</b><span>${t("result.kills")}</span></div>
            <div class="nst-stat"><b>${int(s.maxCombo)}</b><span>${t("result.combo")}</span></div>
            <div class="nst-stat"><b>${compactNumber(Math.round(s.damageDealt))}</b><span>${t("result.damage")}</span></div>
            <div class="nst-stat"><b>${compactNumber(Math.round(s.damageTaken))}</b><span>${t("result.taken")}</span></div>
            <div class="nst-stat"><b>${s.roomsCleared}/${d.roomTotal}</b><span>${t("result.rooms")}</span></div>
          </div>
          ${order.length ? `<div class="nst-result-rwlabel">${t("result.boons", { n: order.length })}</div><div class="nst-rs-boonlist">${order
            .map((id) => {
              const def = getRewardDef(id);
              const lv = d.player?.rewards[id] ?? 1;
              return `<div>${rewardIconHtml(id, "xs")}<span>${escapeHtml(rewardName(def, id))}</span>${def && !def.instant ? `<b>${escapeHtml(t("result.boonLv", { n: lv }))}</b>` : ""}</div>`;
            })
            .join("")}</div>` : ""}
          ${Object.keys(s.killsBy ?? {}).length ? `<div class="nst-result-rwlabel">${t("result.foes")}</div><div class="nst-rs-boonlist">${Object.entries(s.killsBy ?? {})
            .sort((a, b) => b[1] - a[1])
            .map(([arch, n]) => `<div><span>${escapeHtml(enemyLabel(arch))}</span><b>× ${groupNumber(n)}</b></div>`)
            .join("")}</div>` : ""}
        </div>
      </div>`;
    this.box.innerHTML = html;
    this.box.classList.toggle("data-on", this.dataOpen);
  }

  private setData(on: boolean): void {
    this.dataOpen = on;
    this.box.classList.toggle("data-on", on);
    if (on) this.box.querySelector<HTMLElement>('[data-act="dataClose"]')?.focus({ preventScroll: true });
    else this.box.querySelector<HTMLElement>('[data-act="data"]')?.focus({ preventScroll: true });
  }
  private lootHtml(loot: RunLoot): string {
    const items = this.lootItems(loot);
    const pill = (cls: "gold" | "shard" | "crystal", n: number): string =>
      n > 0 ? `<span class="nst-camp-pill ${cls}"><span class="nst-camp-pill-icon">${CAMP_ICONS[cls]}</span>+${groupNumber(n)}</span>` : "";
    let row = pill("gold", loot.gold) + pill("shard", loot.shard) + pill("crystal", loot.crystal);
    items.forEach((it, i) => {
      const slot = itemSlot(it.item);
      const r = it.item.rarity;
      const glow = !it.salvaged && hasAura(r);
      row += `<button type="button" class="nst-camp-item nst-camp-rar-${r}${glow ? ` ${AURA_HOST}` : ""}${it.salvaged ? " salvaged" : ""}${i === this.picked ? " picked" : ""}"
        data-item="${i}" data-rar="${r}" aria-label="${escapeHtml(itemName(it.item))}" title="${escapeHtml(itemName(it.item))}">${glow ? auraHtml(r, it.item.uid) : ""}${itemArtHtml(it.item.defId)}${slot ? SLOT_ICONS[slot] : ""}${it.salvaged ? `<span class="nst-loot-salvmark" aria-hidden="true">${CAMP_ICONS.gold}</span>` : ""}</button>`;
    });
    if (loot.firstClear) row += `<span class="nst-loot-first">${t("result.firstClear")}</span>`;
    if (loot.firstClear && this.data?.stageId === finalStageId()) row += `<span class="nst-loot-first deep">${escapeHtml(t("depth.unlockToast"))}</span>`;
    if (loot.depthFirst) {
      const msg = loot.depth >= DEPTH_MAX ? t("depth.resultMax") : t("depth.resultFirst", { n: loot.depth, next: loot.depth + 1 });
      row += `<span class="nst-loot-first deep">${escapeHtml(msg)}</span>`;
    }
    if (!row) row = `<span class="nst-loot-none">${t("result.nothing")}</span>`;
    let caption = "";
    const cur = items[this.picked];
    if (cur) {
      const slot = itemSlot(cur.item);
      caption = `<span class="nst-camp-rar-${cur.item.rarity} nst-camp-rar-text">${escapeHtml(
        t("result.itemLine", { name: itemName(cur.item), rarity: rarityName(cur.item.rarity), slot: slot ? slotName(slot) : "" }),
      )}</span>`;
      if (cur.salvaged) caption += ` <span class="nst-loot-salv">${t("result.salvaged")}, ${t("result.salvagedGold", { n: groupNumber(cur.gold) })}</span>`;
      if (items.length > 1) caption += `<span class="nst-loot-more">${t("result.itemMore", { i: this.picked + 1, n: items.length })}</span>`;
    }
    let mems = "";
    for (const id of loot.memories ?? []) {
      const m = memoryById(id);
      if (!m) continue;
      mems += `<button type="button" class="nst-loot-mem" data-mem="${escapeHtml(id)}"><span class="nst-loot-memicon">${CAMP_ICONS.memory}</span>
        <span class="nst-loot-memtext"><small>${t("result.memory")}</small><b>${escapeHtml(memoryTitle(m))}</b></span><span class="nst-loot-memgo">${t("result.readNow")}</span></button>`;
    }
    return `<div class="nst-loot nst-camp-theme"><div class="nst-loot-label">${t("result.loot")}</div>
      <div class="nst-loot-row">${row}</div><div class="nst-loot-cap">${caption}</div>${mems ? `<div class="nst-loot-mems">${mems}</div>` : ""}</div>`;
  }

  private lootItems(loot: RunLoot): { item: ItemInstance; salvaged: boolean; gold: number }[] {
    return [
      ...loot.items.map((item) => ({ item, salvaged: false, gold: 0 })),
      ...loot.salvaged.map((s) => ({ item: s.item, salvaged: true, gold: s.gold })),
    ];
  }

  private pick(i: number): void {
    if (i === this.picked) return;
    this.stopIntro();
    this.picked = i;
    this.render();
  }

  private stopIntro(): void {
    this.seq.cancel(true);
    for (const s of this.stops) s();
    this.stops = [];
  }

  private intro(victory: boolean): void {
    if (reducedMotion()) return;
    const box = this.box;
    const seq = this.seq;
    const keep = (a: Animation | null): void => void seq.keep(a);
    const q = <T extends Element>(sel: string): T | null => box.querySelector<T>(sel);
    const all = <T extends Element>(sel: string): T[] => Array.from(box.querySelectorAll<T>(sel));
    const { crimson, gold, paper } = JUICE_COLORS;

    const stage = q<HTMLElement>(".nst-result-stage");
    const title = q<HTMLElement>(".nst-result-title");
    const left = q<HTMLElement>(".nst-rs-left");
    const right = q<HTMLElement>(".nst-rs-right");
    const grade = q<HTMLElement>(".nst-rs-grade");
    const ink = q<HTMLElement>(".nst-result-ink");
    const rays = q<HTMLElement>(".nst-result-rays");
    if (stage) keep(riseIn(stage, 60, 300));
    if (title) {
      keep(
        title.animate(
          [
            { translate: "-60px 0", opacity: 0, filter: "blur(6px)" },
            { translate: "6px 0", opacity: 1, filter: "blur(0px)", offset: 0.7 },
            { translate: "0 0", opacity: 1, filter: "blur(0px)" },
          ],
          { duration: 460, delay: 120, easing: EASE_OUT, fill: "backwards" },
        ),
      );
    }
    const slide = (el: HTMLElement | null, dx: number, delay: number): void => {
      if (el) keep(el.animate([{ translate: `${dx}px 0`, opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 420, delay, easing: EASE_OUT, fill: "backwards" }));
    };
    slide(left, -70, 260);
    slide(right, 70, 340);
    if (ink) {
      keep(
        ink.animate(
          [
            { scale: "0.2", rotate: "-18deg", opacity: 0 },
            { scale: "1.1", rotate: "2deg", opacity: 1, offset: 0.6 },
            { scale: "1", rotate: "0deg", opacity: 1 },
          ],
          { duration: 420, delay: 520, easing: "ease-out", fill: "backwards" },
        ),
      );
    }
    if (rays) keep(rays.animate([{ opacity: 0, scale: "0.3" }, { opacity: 1, scale: "1" }], { duration: 760, delay: 640, easing: EASE_OUT, fill: "backwards" }));
    const gAt = 560;
    if (grade) {
      const ms = 460;
      keep(slam(grade, { from: victory ? 3 : 2.2, rot: -6, ms, delay: gAt }));
      seq.at(gAt + ms * 0.55, () => {
        fxStamp(grade, victory ? crimson : "#5c0914");
        keep(shake(box, { amp: victory ? 8 : 5, ms: 380 }));
        if (victory) {
          flashScreen("#ffd9a0", 0.14, 360);
          burstAt(grade, { colors: [crimson, gold, paper], count: 34, speed: [180, 520], life: [0.45, 0.9], size: [2, 4.5], kinds: ["spark", "star"], radius: 60 });
        } else {
          burstAt(grade, { colors: ["#3a0710", "#5c0914"], kinds: ["ink"], count: 16, speed: [60, 220], life: [0.6, 1.1], size: [2, 4.5], angle: 90, spread: 160, gravity: 520, drag: 1.5, radius: 30 });
        }
        playUi(victory ? "stamp" : "click", victory ? 1 : 0.6);
      });
    }
    const cap = q<HTMLElement>(".nst-rs-gradecap");
    if (cap) keep(riseIn(cap, gAt + 420, 300, 8));
    for (const el of all<HTMLElement>(".nst-rs-center .nst-fell")) keep(riseIn(el, gAt + 520, 340));

    let t = 760;
    let n = 0;
    for (const st of all<HTMLElement>(".nst-rs-goals .nst-star")) {
      const at = t + n * 240;
      keep(riseIn(st, at, 280, 6));
      const mark = st.querySelector("i");
      if (st.classList.contains("on") && mark) {
        const idx = n;
        keep(mark.animate([{ scale: "2.2", opacity: 0 }, { scale: "0.9", opacity: 1, offset: 0.7 }, { scale: "1", opacity: 1 }], { duration: 360, delay: at + 120, easing: EASE_OUT, fill: "backwards" }));
        seq.at(at + 300, () => {
          ringAt(mark, { color: gold, from: 6, to: 34, ms: 380, width: 2 });
          playUi("star", 0.85, idx);
        });
      }
      const fresh = st.querySelector(".nst-star-new");
      if (fresh) keep(popIn(fresh, at + 380, 360, 0.2));
      n++;
    }
    t += n * 240 + 80;
    all<HTMLElement>("[data-c]").forEach((b, i) => {
      const c = this.counts[Number(b.dataset.c)];
      if (!c) return;
      const at = (i === 0 ? 420 : t) + i * 90;
      this.stops.push(countUp(b, c.to, { fmt: c.fmt, ms: 760, delay: at }));
    });
    all<HTMLElement>(".nst-result-rewards > *").forEach((el, i) => keep(popIn(el, gAt + 640 + i * 35, 300, 0.4)));
    let r = 620;
    all<HTMLElement>(".nst-loot-row > *").forEach((el, i) => {
      const at = r + i * 80;
      keep(popIn(el, at, 360, 0.2));
      const rar = el.dataset.rar as Rarity | undefined;
      if ((rar === "epic" || rar === "legend") && !el.classList.contains("salvaged")) {
        seq.at(at + 220, () => {
          fxReveal(el, rar);
          playUi(rar === "legend" ? "revealLegend" : "revealEpic", 0.8);
        });
      }
    });
    r += 300;
    all<HTMLElement>(".nst-loot-mem").forEach((el, i) => keep(riseIn(el, r + i * 90, 320)));
    all<HTMLElement>(".nst-rs-foe").forEach((el, i) => slide(el, 40, r + 120 + i * 110));
    const acts = q<HTMLElement>(".nst-rs-bar");
    if (acts) keep(riseIn(acts, 520, 320, 12));
  }
  private canRestart(): boolean {
    return this.actions.canRestart?.() ?? true;
  }

  private fire(kind: "camp" | "again"): void {
    if (!this.shown || this.fired) return;
    if (kind === "again" && !this.canRestart()) return;
    this.fired = true;
    if (kind === "camp") this.actions.toCamp();
    else this.actions.restart();
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (!this.shown || this.reader.isOpen()) return;
    if (this.dataOpen) {
      if (e.code === "Escape" || e.code === "Enter" || e.code === "NumpadEnter") {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.setData(false);
      }
      return;
    }
    const enter = e.code === "Enter" || e.code === "NumpadEnter";
    const again = this.canRestart();
    if (enter || (e.code === "KeyR" && again)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const retryFirst = again && this.data?.victory === false;
      if (!e.repeat) this.fire(enter && !retryFirst ? "camp" : "again");
    }
  };
}
