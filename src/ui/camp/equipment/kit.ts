import "../../fonts";
import "./kit.css";
import "./strings";
import { RARITY, SLOT_NAMES, type EquipSlot, type Rarity } from "../../../data/equipment";
import { STAT_INFO, STAT_KEYS, type StatKey, type StatSheet } from "../../../data/metaStats";
import type { MetaResult } from "../../../meta/types";
import { flagScreen } from "../../htmlFlags";
import { emberLayerHtml } from "../../embers";
import { screenTransition } from "../../screenFx";
import { getLang, t, tData } from "../../i18n";
import { CAMP_ICONS } from "../campIcons";
import { sealArt } from "../../icons";
import { playUiFx } from "../../../audio/index";

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const fmtCache = new Map<string, Intl.NumberFormat>();

export function fmtNum(v: number, frac = 1): string {
  const key = getLang() + frac;
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(getLang() === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: frac });
    fmtCache.set(key, f);
  }
  return f.format(v);
}

function statFrac(k: StatKey): number {
  if (k === "hp") return 0;
  if (k === "killHeal") return 2;
  return 1;
}

export function statName(k: StatKey): string {
  return tData("stat", k, "name", STAT_INFO[k].name);
}

export function statValue(k: StatKey, v: number, signed = true): string {
  const sign = !signed ? "" : v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}${fmtNum(Math.abs(v), statFrac(k))}${STAT_INFO[k].unit}`;
}

export function statShown(k: StatKey, v: number): boolean {
  return Math.abs(v) >= 0.5 * 10 ** -statFrac(k);
}

export function nonZeroStats(sheet: StatSheet): [StatKey, number][] {
  const out: [StatKey, number][] = [];
  for (const k of STAT_KEYS) {
    const v = sheet[k] ?? 0;
    if (statShown(k, v)) out.push([k, v]);
  }
  return out;
}

export function rarityName(r: Rarity): string {
  return tData("rarity", r, "name", RARITY[r].name);
}

export function slotName(s: EquipSlot): string {
  return tData("slot", s, "name", SLOT_NAMES[s]);
}

export function failText(r: MetaResult): string {
  return r.ok ? "" : t(`campkit.fail.${r.reason}`);
}

const lastHtml = new WeakMap<Element, string>();

export function setHtml(el: Element, html: string): void {
  if (lastHtml.get(el) === html) return;
  lastHtml.set(el, html);
  el.innerHTML = html;
}

export function setText(el: Element, s: string): void {
  if (el.textContent !== s) el.textContent = s;
}

export function setClass(el: Element, cls: string): void {
  if (el.className !== cls) el.className = cls;
}

export const ICON = {
  gold: CAMP_ICONS.gold,
  shard: CAMP_ICONS.shard,
  close: CAMP_ICONS.close,
  lock: CAMP_ICONS.lock,
  power: CAMP_ICONS.power,
  bag: `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"><path d="M17 12 Q24 17 31 12 L28 18 Q40 24 40 34 Q40 42 24 42 Q8 42 8 34 Q8 24 20 18Z"/><path d="M19 18 H29" opacity=".7"/></g></svg>`,
} as const;

const SEAL_SVG = `<svg viewBox="0 0 48 48"><path fill="currentColor" d="M29 6 A19 19 0 1 0 42 34 A15 15 0 1 1 29 6Z"/></svg>`;

export function pillHtml(kind: "gold" | "shard" | "bag", value: string, label: string): string {
  return `<span class="nst-eq-pill ${kind}" title="${esc(label)}" aria-label="${esc(label)} ${esc(value)}">${kind === "shard" ? sealArt("shard") : `<span class="nst-eq-pill-ic">${ICON[kind]}</span>`}<b>${esc(value)}</b></span>`;
}

export function costHtml(kind: "gold" | "shard", value: number, short = false): string {
  return `<span class="nst-eq-cost ${kind}${short ? " short" : ""}">${ICON[kind]}${fmtNum(value, 0)}</span>`;
}

export interface Frame {
  root: HTMLDivElement;
  title: HTMLElement;
  mid: HTMLElement;
  pills: HTMLElement;
  close: HTMLButtonElement;
  body: HTMLElement;
  toast: Toast;
  setOpen(on: boolean): void;
  isOpen(): boolean;
}

export function createFrame(host: HTMLElement, variant: string, onClose: () => void): Frame {
  const root = document.createElement("div");
  root.className = `nst-eq-screen nst-camp-theme ${variant}`;
  root.classList.add("nst-embers-host");
  root.innerHTML = `${emberLayerHtml()}<div class="nst-eq-head">
      <span class="nst-eq-seal" aria-hidden="true">${SEAL_SVG}</span>
      <h2 class="nst-eq-title"></h2>
      <div class="nst-eq-headmid"></div>
      <div class="nst-eq-pills"></div>
      <button type="button" class="nst-eq-close">${ICON.close}</button>
    </div>
    <div class="nst-eq-body"></div>
    <div class="nst-eq-toast" role="status"></div>`;
  const q = <T extends HTMLElement>(sel: string): T => root.querySelector(sel) as T;
  const close = q<HTMLButtonElement>(".nst-eq-close");
  close.addEventListener("click", (e) => {
    e.stopPropagation();
    onClose();
  });
  const stop = (e: Event): void => e.stopPropagation();
  for (const type of ["pointerdown", "pointerup", "pointermove", "touchstart", "touchmove", "mousedown", "click", "dblclick"]) {
    root.addEventListener(type, stop);
  }
  root.addEventListener("wheel", stop, { passive: true });
  root.addEventListener("contextmenu", (e) => e.preventDefault());
  host.appendChild(root);
  const toast = new Toast(q(".nst-eq-toast"));
  let open = false;
  return {
    root,
    title: q(".nst-eq-title"),
    mid: q(".nst-eq-headmid"),
    pills: q(".nst-eq-pills"),
    close,
    body: q(".nst-eq-body"),
    toast,
    setOpen(on: boolean): void {
      if (on === open) return;
      open = on;
      flagScreen(root, on);
      screenTransition(root, on, () => !open);
      if (!on) {
        toast.hide();
        if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      }
    },
    isOpen: () => open,
  };
}

export class Toast {
  private readonly el: HTMLElement;
  private timer = 0;

  constructor(el: HTMLElement) {
    this.el = el;
  }

  show(msg: string, kind: "bad" | "good" = "bad"): void {
    this.el.textContent = msg;
    this.el.className = `nst-eq-toast on ${kind}`;
    if (kind === "bad") playUiFx("error", 0.9);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), 1700);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.el.classList.remove("on");
  }
}

const HOLD_DELAY_MS = 380;
const HOLD_FIRST_MS = 170;
const HOLD_MIN_MS = 70;

export function holdRepeat(btn: HTMLButtonElement, fn: () => boolean): () => void {
  let timer = 0;
  let step = 0;
  let pid = -1;
  const stop = (): void => {
    window.clearTimeout(timer);
    timer = 0;
    if (pid >= 0 && btn.hasPointerCapture(pid)) btn.releasePointerCapture(pid);
    pid = -1;
    btn.classList.remove("held");
  };
  const tick = (): void => {
    step++;
    if (!btn.isConnected || !fn()) {
      stop();
      return;
    }
    timer = window.setTimeout(tick, Math.max(HOLD_MIN_MS, HOLD_FIRST_MS - step * 12));
  };
  btn.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || btn.disabled) return;
    e.preventDefault();
    stop();
    try {
      btn.setPointerCapture(e.pointerId);
      pid = e.pointerId;
    } catch {
    }
    btn.classList.add("held");
    step = 0;
    if (!fn()) {
      stop();
      return;
    }
    timer = window.setTimeout(tick, HOLD_DELAY_MS);
  });
  btn.addEventListener("pointerup", stop);
  btn.addEventListener("pointercancel", stop);
  btn.addEventListener("pointerleave", () => {
    if (pid < 0) stop();
  });
  btn.addEventListener("lostpointercapture", stop);
  btn.addEventListener("click", (e) => {
    if (e.detail === 0 && !btn.disabled) fn();
  });
  return stop;
}
