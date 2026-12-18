import { playUiFx } from "../../../audio/index";
import "./equipment.css";
import { EQUIPS, EQUIP_SLOTS, EQUIP_TUNING, RARITIES, RARITY, type EquipSlot, type ItemInstance, type Rarity } from "../../../data/equipment";
import { sheetPower } from "../../../data/metaStats";
import type { MetaApi } from "../../../meta/types";
import { onLangChange, t } from "../../i18n";
import { itemArtHtml, preloadArt } from "../art";
import { SLOT_ICONS } from "../campIcons";
import { AURA_HOST, auraHtml, hasAura } from "../../juice";
import type { CampScreen, CampScreenDeps, CampScreenFactory } from "../types";
import { attachTips, type Tips } from "../tips";
import { ItemDetail, floatDelta, itemName } from "./detail";
import { HeroStatSheet, heroStatRows, powerTipHtml, statBoxHtml } from "./heroStats";
import { ICON, costHtml, createFrame, esc, fmtNum, pillHtml, rarityName, setHtml, setText, slotName, type Frame } from "./kit";

const LEFT_COL: EquipSlot[] = ["weapon", "helm", "armor"];
const RIGHT_COL: EquipSlot[] = ["gloves", "boots", "charm"];

type Filter = EquipSlot | "all";
type SortMode = "rarity" | "level" | "power" | "new";
const SORTS: SortMode[] = ["rarity", "level", "power", "new"];
const SALV_RARITIES: Rarity[] = ["common", "fine", "rare", "epic"];
const ARM_MS = 2600;
const PEEK_MS = 6000;
const SALV_GLYPH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4l6 6-3 3-6-6z"/><path d="M11 7l-8 8 3 3 8-8"/><path d="M15 15l1.5 4M18 13l3 1.5" opacity=".85"/></svg>`;

const BETTER = `<em class="nst-eq-better" aria-hidden="true"><svg viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M12 30 L24 17 L36 30"/></svg></em>`;

function orbHtml(item: ItemInstance | undefined, slot: EquipSlot, better = false): string {
  const up = better ? BETTER : "";
  if (!item) return `<span class="nst-eq-orb empty">${SLOT_ICONS[slot]}${up}</span>`;
  const rar = RARITY[item.rarity];
  const host = hasAura(item.rarity) ? ` ${AURA_HOST}` : "";
  const max = item.level >= rar.maxLevel ? " max" : "";
  return `<span class="nst-eq-orb r-${item.rarity}${host}" style="--rc:${rar.color}">${auraHtml(item.rarity, item.uid)}${itemArtHtml(item.defId)}${SLOT_ICONS[slot]}<b class="nst-eq-lv${max}">${item.level}</b>${up}</span>`;
}

class EquipmentScreen implements CampScreen {
  private readonly meta: MetaApi;
  private readonly f: Frame;
  private readonly slotsL: HTMLElement;
  private readonly slotsR: HTMLElement;
  private readonly powerLabel: HTMLElement;
  private readonly powerValue: HTMLElement;
  private readonly powerDelta: HTMLElement;
  private readonly powerTipEl: HTMLElement;
  private readonly statTitle: HTMLElement;
  private readonly statMore: HTMLButtonElement;
  private readonly statSum: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly chips: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly detail: ItemDetail;
  private readonly statSheet: HeroStatSheet;
  private readonly unsubs: (() => void)[] = [];
  private readonly tools: HTMLElement;
  private filter: Filter = "all";
  private lastPower = -1;
  private sort: SortMode = "rarity";
  private readonly salvRar = new Set<Rarity>(["common", "fine"]);
  private salvArmed = false;
  private salvTimer = 0;
  private bestUids: number[] = [];
  private salvList: ItemInstance[] = [];
  private salvPeek = false;
  private salvHover = false;
  private peekTimer = 0;
  private readonly tips: Tips;

  constructor(deps: CampScreenDeps) {
    this.meta = deps.ctx.meta;
    this.f = createFrame(deps.host, "nst-eq-equip", () => deps.requestClose());
    this.tips = attachTips(this.f.root);
    this.f.body.innerHTML = `<section class="nst-eq-left nst-eq-panel">
        <div class="nst-eq-figure">
          <div class="nst-eq-col l"></div>
          <div class="nst-eq-mid"><div class="nst-eq-hero" aria-hidden="true"></div>
            <div class="nst-eq-power"><small></small><b></b><i class="nst-eq-pdelta" aria-hidden="true"></i></div></div>
          <div class="nst-eq-col r"></div>
        </div>
        <div class="nst-eq-statbox">
          <div class="nst-eq-stathead"><span class="nst-eq-stattitle"></span>
            <button type="button" class="nst-eq-statmore"><span></span>${ICON.power}</button></div>
          <div class="nst-eq-sum"></div>
          <div class="nst-eq-stats nst-eq-scroll"></div>
        </div>
      </section>
      <section class="nst-eq-bag nst-eq-panel">
        <div class="nst-eq-bagmain">
          <div class="nst-eq-chips"></div>
          <div class="nst-eq-grid nst-eq-scroll"></div>
        </div>
        <aside class="nst-eq-tools nst-eq-scroll"></aside>
      </section>`;
    const q = <T extends HTMLElement>(sel: string): T => this.f.body.querySelector(sel) as T;
    this.slotsL = q(".nst-eq-col.l");
    this.slotsR = q(".nst-eq-col.r");
    this.powerLabel = q(".nst-eq-power small");
    this.powerValue = q(".nst-eq-power b");
    this.powerDelta = q(".nst-eq-power .nst-eq-pdelta");
    this.powerTipEl = q(".nst-eq-power");
    this.statTitle = q(".nst-eq-stattitle");
    this.statMore = q(".nst-eq-statmore");
    this.statSum = q(".nst-eq-sum");
    this.stats = q(".nst-eq-stats");
    this.chips = q(".nst-eq-chips");
    this.grid = q(".nst-eq-grid");
    this.tools = q(".nst-eq-tools");
    this.detail = new ItemDetail(this.f.body, this.meta, this.f.toast, () => this.select(null), (uid) => this.select(uid));
    this.tools.addEventListener("click", (e) => this.onTool(e));
    this.tools.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      this.setHover(!!(e.target as HTMLElement).closest(".nst-eq-tsec.qsalv"));
    });
    this.tools.addEventListener("pointerleave", () => this.setHover(false));
    this.statSheet = new HeroStatSheet(this.f.body, this.meta, () => this.toggleStats(false));
    preloadArt();
    q<HTMLElement>(".nst-eq-statbox").addEventListener("click", () => this.toggleStats(!this.statSheet.isOpen));

    const onSlot = (e: Event): void => {
      const b = (e.target as HTMLElement).closest<HTMLElement>(".nst-eq-slot");
      if (b?.dataset.slot) this.pickSlot(b.dataset.slot as EquipSlot);
    };
    this.slotsL.addEventListener("click", onSlot);
    this.slotsR.addEventListener("click", onSlot);
    this.chips.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>(".nst-eq-chip");
      if (b?.dataset.f) {
        this.filter = b.dataset.f as Filter;
        this.render();
      }
    });
    this.grid.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>(".nst-eq-item");
      if (!b?.dataset.uid) return;
      const uid = Number(b.dataset.uid);
      if (!this.salvArmed) this.endPeek();
      this.select(this.detail.current === uid ? null : uid);
    });

    this.unsubs.push(this.meta.onChange(() => this.changed()));
    this.unsubs.push(onLangChange(() => this.changed()));
  }

  open(): void {
    this.f.setOpen(true);
    this.render();
  }

  close(): void {
    this.tips.hide();
    this.f.setOpen(false);
    this.disarmSalv();
    this.endPeek();
    this.salvHover = false;
    this.filter = "all";
    this.lastPower = -1;
    this.detail.show(null);
    this.statSheet.show(false);
    this.grid.scrollTop = 0;
  }

  isOpen(): boolean {
    return this.f.isOpen();
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    this.disarmSalv();
    this.endPeek();
    this.tips.dispose();
    this.detail.dispose();
    this.statSheet.dispose();
    this.f.root.remove();
  }

  private changed(): void {
    if (this.f.isOpen()) this.render();
  }

  private pickSlot(slot: EquipSlot): void {
    const uid = this.meta.data.equipped[slot];
    this.filter = slot;
    this.statSheet.show(false);
    if (uid === null) {
      this.detail.show(null);
      this.f.toast.show(t("eq.slotEmptyHint", { slot: slotName(slot) }), "good");
    } else {
      this.detail.show(this.detail.current === uid ? null : uid);
    }
    this.render();
  }

  private select(uid: number | null): void {
    if (uid !== null) this.statSheet.show(false);
    this.detail.show(uid);
    this.render();
  }

  private toggleStats(on: boolean): void {
    if (on) this.detail.show(null);
    this.statSheet.show(on);
    this.render();
  }

  private render(): void {
    const d = this.meta.data;
    if (this.detail.current !== null && !this.meta.getItem(this.detail.current)) this.detail.show(null);
    const sel = this.detail.current;

    if (this.f.title.textContent !== t("eq.title")) this.f.title.textContent = t("eq.title");
    this.f.close.setAttribute("aria-label", t("campkit.close"));
    const bag = d.items.filter((it) => !this.meta.isEquipped(it.uid));
    const full = bag.length >= EQUIP_TUNING.bagSize;
    setHtml(
      this.f.pills,
      pillHtml("gold", fmtNum(d.gold, 0), t("campkit.gold")) +
        pillHtml("bag", `${bag.length}/${EQUIP_TUNING.bagSize}`, t("eq.bag")).replace("nst-eq-pill bag", `nst-eq-pill bag${full ? " full" : ""}`),
    );

    const best = new Map<EquipSlot, { uid: number; power: number }>();
    for (const s of EQUIP_SLOTS) {
      const uid = d.equipped[s];
      const it = uid === null ? undefined : this.meta.getItem(uid);
      best.set(s, { uid: -1, power: it ? sheetPower(this.meta.itemSheet(it)) : 0 });
    }
    for (const it of bag) {
      const s = EQUIPS[it.defId]?.slot;
      const cur = s ? best.get(s) : undefined;
      if (!cur) continue;
      const p = sheetPower(this.meta.itemSheet(it));
      if (p > cur.power) {
        cur.uid = it.uid;
        cur.power = p;
      }
    }
    const better = new Set<number>();
    const slotBetter = new Set<EquipSlot>();
    for (const [s, b] of best) {
      if (b.uid < 0) continue;
      better.add(b.uid);
      slotBetter.add(s);
    }

    const slotHtml = (s: EquipSlot): string => {
      const uid = d.equipped[s];
      const item = uid === null ? undefined : this.meta.getItem(uid);
      const cls = `nst-eq-slot${item ? "" : " empty"}${this.filter === s ? " on" : ""}${item && item.uid === sel ? " sel" : ""}`;
      const label = (item ? itemName(item) : t("eq.emptySlot")) + (slotBetter.has(s) ? `, ${t("eq.betterInBag")}` : "");
      return `<button type="button" class="${cls}" data-slot="${s}" aria-label="${esc(slotName(s))}: ${esc(label)}">${orbHtml(item, s, slotBetter.has(s))}<span class="nst-eq-slotname">${esc(slotName(s))}</span></button>`;
    };
    setHtml(this.slotsL, LEFT_COL.map(slotHtml).join(""));
    setHtml(this.slotsR, RIGHT_COL.map(slotHtml).join(""));

    const power = this.meta.power();
    setText(this.powerLabel, t("eq.power"));
    setText(this.powerValue, fmtNum(power, 0));
    this.powerTipEl.dataset.tip = powerTipHtml(this.meta);
    if (this.lastPower >= 0 && power !== this.lastPower) this.flashPower(power - this.lastPower);
    this.lastPower = power;
    const box = statBoxHtml(heroStatRows(this.meta));
    setText(this.statTitle, t("eq.heroStats"));
    setHtml(this.statMore.firstElementChild as HTMLElement, esc(t("eq.statDetail")));
    this.statMore.setAttribute("aria-label", `${t("eq.heroStats")}: ${t("eq.statDetail")}`);
    this.statMore.setAttribute("aria-expanded", String(this.statSheet.isOpen));
    this.statMore.classList.toggle("on", this.statSheet.isOpen);
    setHtml(this.statSum, box.summary);
    setHtml(this.stats, box.list);

    const counts: Record<string, number> = { all: bag.length };
    for (const it of bag) {
      const s = EQUIPS[it.defId]?.slot;
      if (s) counts[s] = (counts[s] ?? 0) + 1;
    }
    let chips = `<button type="button" class="nst-eq-chip all${this.filter === "all" ? " on" : ""}" data-f="all"><span>${esc(t("eq.all"))}</span></button>`;
    for (const s of EQUIP_SLOTS) {
      const on = this.filter === s;
      chips += `<button type="button" class="nst-eq-chip${on ? " on" : ""}${counts[s] ? "" : " zero"}" data-f="${s}" aria-label="${esc(slotName(s))}" title="${esc(slotName(s))}"><span>${SLOT_ICONS[s]}${on ? `<em>${esc(slotName(s))}</em>` : ""}</span></button>`;
    }
    chips += `<span class="nst-eq-sortnote">${esc(t("eq.sortBy", { mode: t(`eq.sort.${this.sort}`) }))}</span>`;
    setHtml(this.chips, chips);

    const rIdx = (r: ItemInstance["rarity"]): number => RARITIES.indexOf(r);
    const sIdx = (it: ItemInstance): number => EQUIP_SLOTS.indexOf(EQUIPS[it.defId]?.slot ?? "charm");
    const powerOf = new Map<number, number>();
    const pw = (it: ItemInstance): number => {
      let v = powerOf.get(it.uid);
      if (v === undefined) {
        v = sheetPower(this.meta.itemSheet(it));
        powerOf.set(it.uid, v);
      }
      return v;
    };
    const tie = (a: ItemInstance, b: ItemInstance): number => rIdx(b.rarity) - rIdx(a.rarity) || b.level - a.level || sIdx(a) - sIdx(b) || a.uid - b.uid;
    const cmp: Record<SortMode, (a: ItemInstance, b: ItemInstance) => number> = {
      rarity: tie,
      level: (a, b) => b.level - a.level || tie(a, b),
      power: (a, b) => pw(b) - pw(a) || tie(a, b),
      new: (a, b) => b.uid - a.uid,
    };
    const list = bag.filter((it) => this.filter === "all" || EQUIPS[it.defId]?.slot === this.filter).sort(cmp[this.sort]);
    this.bestUids = [...best.values()].filter((b) => b.uid >= 0).map((b) => b.uid);
    this.renderTools(bag, better);
    const peek = this.peekOn();
    const salvSet = peek ? new Set(this.salvList.map((it) => it.uid)) : null;
    this.grid.classList.toggle("peek", peek);
    this.grid.classList.toggle("armed", peek && this.salvArmed);
    const gridHtml =
      list.length === 0
        ? `<div class="nst-eq-none">${esc(t(bag.length === 0 ? "eq.emptyBag" : "eq.emptyFilter"))}</div>`
        : list
            .map((it) => {
              const slot = EQUIPS[it.defId]?.slot ?? "charm";
              const up = better.has(it.uid);
              const gone = salvSet?.has(it.uid) ?? false;
              const label = itemName(it) + (up ? `, ${t("eq.better")}` : "") + (gone ? `, ${t("eq.willSalv")}` : "");
              const mark = salvSet ? (gone ? " salv" : " keep") : "";
              return `<button type="button" class="nst-eq-item${it.uid === sel ? " sel" : ""}${mark}" data-uid="${it.uid}" aria-label="${esc(label)}">${orbHtml(it, slot, up)}${
                gone ? `<i class="nst-eq-salvmark" aria-hidden="true">${SALV_GLYPH}</i>` : ""
              }</button>`;
            })
            .join("");
    const spare = list.length === 0 ? 0 : this.filter === "all" ? EQUIP_TUNING.bagSize - list.length : (8 - (list.length % 8)) % 8;
    setHtml(this.grid, gridHtml + `<i class="nst-eq-cell" aria-hidden="true"></i>`.repeat(Math.max(0, spare)));

    this.f.root.classList.toggle("has-detail", sel !== null || this.statSheet.isOpen);
    this.detail.render();
    this.statSheet.render();
  }

  private renderTools(bag: ItemInstance[], better: Set<number>): void {
    const cap = EQUIP_TUNING.bagSize;
    const pct = Math.min(100, (bag.length / cap) * 100);
    const byRar: Record<string, number> = {};
    for (const it of bag) byRar[it.rarity] = (byRar[it.rarity] ?? 0) + 1;
    const rarRows = RARITIES.map(
      (r) =>
        `<span class="nst-eq-rcount${byRar[r] ? "" : " zero"}" style="--rc:${RARITY[r].color}"><i></i>${esc(rarityName(r))}<b>${byRar[r] ?? 0}</b></span>`,
    ).join("");
    const full = bag.length >= cap;

    const sorts = SORTS.map(
      (s) => `<button type="button" class="nst-eq-seg${this.sort === s ? " on" : ""}" data-sort="${s}" aria-pressed="${this.sort === s}">${esc(t(`eq.sort.${s}`))}</button>`,
    ).join("");

    const n = this.bestUids.length;
    const autoTip = esc(n ? t("eq.autoEquipN", { n }) : t("eq.autoEquipNone"));
    const auto = `<button type="button" class="nst-eq-btn main nst-eq-auto${n ? "" : " dim"}" data-act="auto" data-tip="${esc(autoTip)}"><span class="long">${esc(t("eq.autoEquip"))}</span><span class="short">${esc(t("eq.autoShort"))}</span>${n ? `<em class="nst-eq-autobadge">${n}</em>` : ""}</button>`;

    this.salvList = bag.filter((it) => this.salvRar.has(it.rarity) && it.level <= 1 && !better.has(it.uid));
    const gold = this.salvList.reduce((s, it) => s + this.meta.salvageValue(it.uid), 0);
    if (this.salvList.length === 0) this.disarmSalv();
    const rarChips = SALV_RARITIES.map(
      (r) =>
        `<button type="button" class="nst-eq-rchip${this.salvRar.has(r) ? " on" : ""}" data-rar="${r}" style="--rc:${RARITY[r].color}" aria-pressed="${this.salvRar.has(r)}">${esc(rarityName(r))}</button>`,
    ).join("");
    const salvBtn = `<button type="button" class="nst-eq-btn danger nst-eq-qsalv${this.salvList.length ? "" : " dim"}${this.salvArmed ? " armed" : ""}" data-act="salv"><span class="long">${esc(
      this.salvArmed ? t("eq.confirm") : t("eq.quickSalvN", { n: this.salvList.length }),
    )}</span><span class="short">${esc(this.salvArmed ? t("eq.confirm") : t("eq.quickSalvShort", { n: this.salvList.length }))}</span>${costHtml("gold", gold)}</button>`;

    setHtml(
      this.tools,
      `<div class="nst-eq-tsec cap"><div class="nst-eq-thead"><span>${esc(t("eq.bag"))}</span><b class="${full ? "full" : ""}">${bag.length}/${cap}</b></div>
        <span class="nst-eq-capbar${full ? " full" : ""}"><i style="width:${pct.toFixed(1)}%"></i></span>
        <div class="nst-eq-rcounts">${rarRows}</div></div>
      <div class="nst-eq-tsec sort"><div class="nst-eq-thead"><span>${esc(t("eq.sortTitle"))}</span></div><div class="nst-eq-segs">${sorts}</div></div>
      <div class="nst-eq-tsec autoeq"><div class="nst-eq-thead"><span>${esc(t("eq.autoTitle"))}</span></div>${auto}</div>
      <div class="nst-eq-tsec qsalv"><div class="nst-eq-thead"><span>${esc(t("eq.quickSalv"))}</span><i class="nst-eq-info" tabindex="0" data-tip="${esc(esc(t("eq.quickSalvNote")))}">i</i></div>
        <div class="nst-eq-rchips">${rarChips}</div>
        ${
          this.peekOn()
            ? `<p class="nst-eq-tnote peek${this.salvList.length ? "" : " none"}">${esc(
                this.salvList.length ? t("eq.salvPeek", { n: this.salvList.length }) : t("eq.salvPeekNone"),
              )}</p>`
            : ""
        }${salvBtn}</div>`,
    );
  }

  private onTool(e: Event): void {
    const el = e.target as HTMLElement;
    const sort = el.closest<HTMLElement>("[data-sort]")?.dataset.sort as SortMode | undefined;
    if (sort) {
      const strip = window.matchMedia("(max-width: 1000px), (max-height: 599px)").matches;
      this.sort = strip && sort === this.sort ? (SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length] ?? "rarity") : sort;
      this.render();
      return;
    }
    const rar = el.closest<HTMLElement>("[data-rar]")?.dataset.rar as Rarity | undefined;
    if (rar) {
      if (this.salvRar.has(rar)) this.salvRar.delete(rar);
      else this.salvRar.add(rar);
      this.disarmSalv();
      this.filter = "all";
      this.startPeek();
      this.render();
      this.revealSalv();
      return;
    }
    const act = el.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "auto") this.autoEquip();
    else if (act === "salv") this.quickSalvage();
  }

  private autoEquip(): void {
    const ids = this.bestUids.slice();
    if (ids.length === 0) {
      this.f.toast.show(t("eq.autoEquipNone"));
      return;
    }
    let done = 0;
    for (const uid of ids) if (this.meta.equip(uid).ok) done++;
    if (done > 0) {
      this.f.toast.show(t("eq.autoEquipDone", { n: done }), "good");
      playUiFx("equip", 1);
    }
  }

  private quickSalvage(): void {
    const list = this.salvList.slice();
    if (list.length === 0) {
      this.f.toast.show(t("eq.quickSalvNone"));
      return;
    }
    if (!this.salvArmed) {
      this.salvArmed = true;
      window.clearTimeout(this.salvTimer);
      this.salvTimer = window.setTimeout(() => {
        this.salvArmed = false;
        if (this.f.isOpen()) this.render();
      }, ARM_MS);
      if (this.filter !== "all") this.filter = "all";
      this.startPeek();
      this.render();
      this.revealSalv();
      return;
    }
    this.disarmSalv();
    this.endPeek();
    let gold = 0;
    let n = 0;
    for (const it of list) {
      if (this.meta.isEquipped(it.uid)) continue;
      const g = this.meta.salvageValue(it.uid);
      if (this.meta.salvageItem(it.uid).ok) {
        gold += g;
        n++;
      }
    }
    if (n > 0) this.f.toast.show(t("eq.quickSalvDone", { n, gold: fmtNum(gold, 0) }), "good");
    this.render();
  }

  private disarmSalv(): void {
    window.clearTimeout(this.salvTimer);
    this.salvArmed = false;
  }

  private peekOn(): boolean {
    return this.salvPeek || this.salvHover || this.salvArmed;
  }

  private startPeek(): void {
    this.salvPeek = true;
    window.clearTimeout(this.peekTimer);
    this.peekTimer = window.setTimeout(() => {
      this.salvPeek = false;
      if (this.f.isOpen()) this.render();
    }, PEEK_MS);
  }

  private endPeek(): void {
    window.clearTimeout(this.peekTimer);
    this.salvPeek = false;
  }

  private setHover(on: boolean): void {
    if (on === this.salvHover) return;
    this.salvHover = on;
    if (this.f.isOpen()) this.render();
  }

  private revealSalv(): void {
    const first = this.grid.querySelector<HTMLElement>(".nst-eq-item.salv");
    if (!first) return;
    const g = this.grid.getBoundingClientRect();
    const r = first.getBoundingClientRect();
    if (r.top < g.top || r.bottom > g.bottom) this.grid.scrollTop += r.top - g.top - 8;
  }

  private flashPower(diff: number): void {
    if (this.detail.current !== null) this.detail.flashPower(diff);
    else floatDelta(this.powerDelta, (diff > 0 ? "+" : "-") + fmtNum(Math.abs(diff), 0), diff > 0);
  }
}

export const createEquipmentScreen: CampScreenFactory = (deps) => new EquipmentScreen(deps);
