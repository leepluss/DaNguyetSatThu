import { EQUIP_SLOTS } from "../../../data/equipment";
import { CORE_STATS, statTotals, type StatTotal } from "../../../data/heroBase";
import { STAT_CAPS, STAT_KEYS, addSheet, type StatKey, type StatSheet } from "../../../data/metaStats";
import type { MetaApi } from "../../../meta/types";
import { t } from "../../i18n";
import { ICON, esc, fmtNum, setHtml, setText, statName, statShown, statValue } from "./kit";

const SUMMARY: readonly StatKey[] = ["hp", "dmgPct", "critPct"];

export function powerTipHtml(meta: MetaApi): string {
  const rows = heroStatRows(meta).filter((r) => CORE_STATS.includes(r.key));
  const cells = rows.map((r) => `<tr><td>${esc(statName(r.key))}</td><td>${statValue(r.key, r.total, false)}</td></tr>`).join("");
  return `<b>${esc(t("camp.power"))} ${fmtNum(meta.power(), 0)}</b><span class="nst-ftip-p">${esc(t("camp.powerTip"))}</span><table>${cells}</table><span class="nst-ftip-note">${esc(t("camp.powerHow"))}</span>`;
}

export function heroStatRows(meta: MetaApi): StatTotal[] {
  const gear: StatSheet = {};
  for (const s of EQUIP_SLOTS) {
    const uid = meta.data.equipped[s];
    const it = uid === null ? undefined : meta.getItem(uid);
    if (it) addSheet(gear, meta.itemSheet(it));
  }
  const total = meta.sheet();
  const sigil: StatSheet = {};
  for (const k of STAT_KEYS) {
    const v = (total[k] ?? 0) - (gear[k] ?? 0);
    if (Math.abs(v) > 1e-9) sigil[k] = v;
  }
  return statTotals(gear, sigil);
}

function visible(rows: StatTotal[]): StatTotal[] {
  return rows.filter((r) => CORE_STATS.includes(r.key) || statShown(r.key, r.gear + r.sigil));
}

const total = (r: StatTotal): string => statValue(r.key, r.total, false);

function splitText(r: StatTotal): string {
  const sign = r.bonus < 0 ? "-" : "+";
  const cap = r.capped ? ` · ${t("eq.capped", { v: statValue(r.key, STAT_CAPS[r.key] ?? 0) })}` : "";
  return `${t("eq.src.base")} ${statValue(r.key, r.base, false)} ${sign} ${statValue(r.key, Math.abs(r.bonus), false)}${cap}`;
}

export function statBoxHtml(rows: StatTotal[]): { summary: string; list: string } {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const summary = SUMMARY.map((k) => {
    const r = byKey.get(k);
    if (!r) return "";
    const plus = statShown(k, r.bonus) ? `<i>${statValue(k, r.bonus)}</i>` : `<i class="zero">${esc(t("eq.src.base"))}</i>`;
    return `<div class="nst-eq-sumcell"><small>${esc(statName(k))}</small><b>${total(r)}</b>${plus}</div>`;
  }).join("");
  const list = visible(rows)
    .map((r) => {
      const tip = statShown(r.key, r.bonus) ? `<b>${esc(statName(r.key))}</b>${esc(splitText(r))}` : `<b>${esc(statName(r.key))}</b>${esc(t("eq.src.base"))}`;
      return `<div class="nst-eq-stat${statShown(r.key, r.bonus) ? " up" : ""}" data-tip="${esc(tip)}"><span class="k">${esc(statName(r.key))}</span><b class="v">${total(r)}</b></div>`;
    })
    .join("");
  return { summary, list };
}

export class HeroStatSheet {
  readonly el: HTMLElement;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly body: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly meta: MetaApi;
  private on = false;

  constructor(parent: HTMLElement, meta: MetaApi, onClose: () => void) {
    this.meta = meta;
    const el = document.createElement("div");
    el.className = "nst-eq-detail nst-eq-hstats";
    el.setAttribute("role", "dialog");
    el.innerHTML = `<div class="nst-eq-dhead"><div class="nst-eq-dinfo"><span class="nst-eq-hsico" aria-hidden="true">${ICON.power}</span>
        <div class="nst-eq-dtext"><div class="nst-eq-dname"></div><div class="nst-eq-dsub"></div></div></div>
        <button type="button" class="nst-eq-dclose">${ICON.close}</button></div>
      <div class="nst-eq-dscroll nst-eq-scroll"></div>`;
    const q = <T extends HTMLElement>(sel: string): T => el.querySelector(sel) as T;
    this.el = el;
    this.title = q(".nst-eq-dname");
    this.sub = q(".nst-eq-dsub");
    this.body = q(".nst-eq-dscroll");
    this.closeBtn = q(".nst-eq-dclose");
    this.closeBtn.addEventListener("click", () => onClose());
    parent.appendChild(el);
  }

  get isOpen(): boolean {
    return this.on;
  }

  show(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    if (on) this.body.scrollTop = 0;
    this.render();
  }

  render(): void {
    this.el.classList.toggle("on", this.on);
    if (!this.on) return;
    setText(this.title, t("eq.heroStats"));
    this.closeBtn.setAttribute("aria-label", t("eq.closeStats"));
    setHtml(this.sub, `${esc(t("eq.power"))} <b class="nst-eq-hspow">${fmtNum(this.meta.power(), 0)}</b>`);
    const part = (cls: string, label: string, k: StatKey, v: number, signed: boolean): string =>
      `<span class="${cls}">${esc(label)} <b>${statValue(k, v, signed)}</b></span>`;
    let html = `<p class="nst-eq-hshint">${esc(t("eq.statHint"))}</p>`;
    for (const r of visible(heroStatRows(this.meta))) {
      let parts = part("b", t("eq.src.base"), r.key, r.base, false);
      if (statShown(r.key, r.gear)) parts += part("g", t("eq.src.gear"), r.key, r.gear, true);
      if (statShown(r.key, r.sigil)) parts += part("s", t("eq.src.sigil"), r.key, r.sigil, true);
      if (r.capped) parts += `<span class="cap">${esc(t("eq.capped", { v: statValue(r.key, STAT_CAPS[r.key] ?? 0) }))}</span>`;
      html += `<div class="nst-eq-srow"><div class="top"><span class="k">${esc(statName(r.key))}</span><b class="v">${total(r)}</b></div><div class="parts">${parts}</div></div>`;
    }
    setHtml(this.body, html);
  }

  dispose(): void {
    this.el.remove();
  }
}
