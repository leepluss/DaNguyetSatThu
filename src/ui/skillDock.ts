import { playUiFx } from "../audio/index";
import "./dock.css";
import { COMBAT, MOVES } from "../data/moves";
import type { MoveId } from "../data/moves";
import { SIM_HZ } from "../sim/core/constants";
import type { PlayerEntity } from "../sim/core/entity";
import type { ButtonName } from "../sim/core/input";
import { dashRechargeTicks, maxDashCharges } from "../sim/player/state";
import { onLangChange, t } from "./i18n";
import { ICONS, MOON_RING_SVG } from "./icons";
import { primaryKey } from "./keyLabels";
import { onBindingsChange } from "../input/bindings";
import { DOCK_POSITIONS, hudLayout, onHudLayout, touchDockGeom } from "./hudLayout";
import { isTouchMode, onTouchModeChange } from "./touchMode";

const PC_ROW: readonly DockSlot[] = ["skill1", "skill2", "skill3", "dash"];
const PC_SMALL = 60;
const PC_ATTACK = 80;
const PC_ULT = 62;
const PC_GAP = 18;

export type DockSlot = "attack" | "dash" | "skill1" | "skill2" | "skill3" | "ultimate";
export const DOCK_SLOTS: readonly DockSlot[] = ["attack", "dash", "skill1", "skill2", "skill3", "ultimate"];

export const SLOT_BUTTON: Readonly<Record<DockSlot, ButtonName>> = {
  attack: "Attack",
  dash: "Dash",
  skill1: "Skill1",
  skill2: "Skill2",
  skill3: "Skill3",
  ultimate: "Ultimate",
};

function slotName(slot: DockSlot): string {
  return t(`skill.${slot}`);
}

const SKILL_MOVES: readonly MoveId[] = ["crescent", "pursuit", "whirl"];

const MAX_PIPS = 4;

const TOUCH_HIT_PAD = 16;

let touchScale = 1;
const liveDocks = new Set<SkillDock>();

export function setTouchScale(k: number): void {
  if (!Number.isFinite(k) || k <= 0 || k === touchScale) return;
  touchScale = k;
  for (const dock of liveDocks) dock.layout();
}

interface SealGeom {
  cx: number;
  cy: number;
  r: number;
}

interface SealParts {
  key: string;
  cd: HTMLElement;
  cdt: HTMLElement;
  ring: SVGElement | null;
}

interface SkillCache {
  ticks: number;
  observedMax: number;
}

function secondsText(ticks: number): string {
  if (ticks <= 0) return "";
  const s = ticks / SIM_HZ;
  return s < 1 ? s.toFixed(1) : String(Math.ceil(s));
}

export class SkillDock {
  readonly root: HTMLDivElement;
  readonly seals: Readonly<Record<DockSlot, HTMLDivElement>>;
  refs = 0;
  private readonly cdText = new Map<HTMLElement, string>();
  private readonly vars = new Map<string, string>();
  private readonly parts = new Map<HTMLElement, SealParts>();
  private readonly skills: SkillCache[] = [0, 1, 2].map(() => ({ ticks: 0, observedMax: 1 }));
  private readonly pips: HTMLElement;
  private pipCount = -1;
  private pipOn = -1;
  private readonly resizeObs: ResizeObserver;
  private readonly offTouch: () => void;
  private readonly offLang: () => void;
  private readonly offKeys: () => void;
  private readonly offLayout: () => void;
  private wasReady = false;
  private readonly geom = new Map<DockSlot, SealGeom>();
  private hitPad = 0;

  constructor(uiRoot: HTMLElement) {
    const root = document.createElement("div");
    root.className = "nst-dock";
    const seals = {} as Record<DockSlot, HTMLDivElement>;
    for (const slot of DOCK_SLOTS) {
      const el = document.createElement("div");
      el.dataset.slot = slot;
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", slotName(slot));
      const shape = slot === "attack" ? "round" : slot === "dash" ? "ink" : slot === "ultimate" ? "moon" : "square";
      el.className = `nst-seal ${shape}`;
      el.innerHTML =
        ICONS[slot] + (slot === "ultimate" ? MOON_RING_SVG : "") +
        `<div class="nst-cd"></div><div class="nst-cdt"></div>` +
        `<span class="nst-key">${primaryKey(SLOT_BUTTON[slot])}</span>`;
      root.appendChild(el);
      seals[slot] = el;
    }
    this.root = root;
    this.seals = seals;
    for (const slot of DOCK_SLOTS) {
      const el = seals[slot];
      this.parts.set(el, {
        key: `${slot}--cd`,
        cd: el.querySelector<HTMLElement>(".nst-cd")!,
        cdt: el.querySelector<HTMLElement>(".nst-cdt")!,
        ring: el.querySelector<SVGElement>(".nst-moon-ring"),
      });
    }
    this.pips = document.createElement("div");
    this.pips.className = "nst-pips";
    seals.dash.appendChild(this.pips);
    uiRoot.appendChild(root);

    this.resizeObs = new ResizeObserver(() => this.layout());
    this.resizeObs.observe(root);
    this.offTouch = onTouchModeChange(() => this.layout());
    const relabel = (): void => {
      for (const slot of DOCK_SLOTS) {
        const el = this.seals[slot];
        el.setAttribute("aria-label", slotName(slot));
        const key = el.querySelector(".nst-key");
        if (key) key.textContent = primaryKey(SLOT_BUTTON[slot]);
      }
    };
    this.offLang = onLangChange(relabel);
    this.offKeys = onBindingsChange(relabel);
    this.offLayout = onHudLayout(() => this.layout());
    liveDocks.add(this);
    this.layout();
  }

  nearestSlot(clientX: number, clientY: number): DockSlot | null {
    const box = this.root.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    let best: DockSlot | null = null;
    let bestGap = Infinity;
    for (const [slot, g] of this.geom) {
      const gap = Math.hypot(x - g.cx, y - g.cy) - g.r;
      if (gap < bestGap) {
        bestGap = gap;
        best = slot;
      }
    }
    return bestGap <= this.hitPad ? best : null;
  }

  update(p: PlayerEntity | undefined): void {
    if (!p) return;
    const s = this.seals;

    const hasMods = p.mods !== undefined;
    const maxCharges = Math.max(1, Math.min(MAX_PIPS, hasMods ? maxDashCharges(p) : Math.round(COMBAT.dashCharges)));
    if (maxCharges !== this.pipCount) {
      this.pipCount = maxCharges;
      this.pipOn = -1;
      this.pips.innerHTML = "<i></i>".repeat(maxCharges);
      this.pips.dataset.n = String(maxCharges);
    }
    if (p.dashCharges !== this.pipOn) {
      this.pipOn = p.dashCharges;
      this.pips.querySelectorAll("i").forEach((pip, i) => pip.classList.toggle("on", i < p.dashCharges));
      s.dash.classList.toggle("empty", p.dashCharges <= 0);
    }
    const rechargeMax = Math.max(1, hasMods ? dashRechargeTicks(p) : COMBAT.dashRechargeSec * SIM_HZ, p.dashRechargeTicks);
    const dashWait = p.dashCharges <= 0 ? p.dashRechargeTicks : 0;
    this.setCd(s.dash, dashWait / rechargeMax, secondsText(dashWait));

    for (let i = 0; i < 3; i++) {
      const slot = (["skill1", "skill2", "skill3"] as const)[i]!;
      const ticks = p.cooldowns[i] ?? 0;
      const c = this.skills[i]!;
      if (ticks > c.ticks) c.observedMax = Math.max(ticks, 1);
      if (ticks <= 0 && c.ticks > 0) {
        this.flash(s[slot]);
        playUiFx("ready", 0.5);
      }
      c.ticks = ticks;
      const dataCd = MOVES[SKILL_MOVES[i]!]?.cooldown ?? 0;
      const max = dataCd > 0 ? Math.max(dataCd * SIM_HZ, ticks) : c.observedMax;
      this.setCd(s[slot], ticks / max, secondsText(ticks));
      this.toggle(s[slot], "cooling", ticks > 0);
    }

    const ult = s.ultimate;
    const gaugeMax = Math.max(1, COMBAT.gaugeMax);
    const active = p.eclipseTicks > 0;
    const frac = Math.min(1, Math.max(0, p.gauge / gaugeMax));
    const ready = !active && frac >= 1;
    this.toggle(ult, "active", active);
    this.toggle(ult, "ready", ready);
    if (ready && !this.wasReady) {
      this.flash(ult);
      playUiFx("ultReady", 0.75);
    }
    this.wasReady = ready;
    let ring = frac;
    let lit = frac;
    if (active) {
      ring = p.eclipseTicks / Math.max(1, COMBAT.eclipseDurationSec * SIM_HZ);
      lit = 1;
    }
    const ultParts = this.parts.get(ult);
    if (ultParts?.ring) this.setVar(ultParts.ring, "ult--ring", "--ring", (Math.round(Math.min(1, ring) * 200) / 2).toFixed(1));
    if (ultParts) this.setVar(ultParts.cd, ultParts.key, "--cd", (Math.round((1 - lit) * 240) / 240).toFixed(4));
    this.toggle(ult, "charging", !active && !ready);
    this.setText(ultParts?.cdt ?? null, active ? secondsText(p.eclipseTicks) : "");
  }

  dispose(): void {
    liveDocks.delete(this);
    this.resizeObs.disconnect();
    this.offTouch();
    this.offLang();
    this.offKeys();
    this.offLayout();
    this.root.remove();
  }

  layout(): void {
    const W = this.root.clientWidth;
    const H = this.root.clientHeight;
    if (W === 0 || H === 0) return;
    this.geom.clear();
    const place = (slot: DockSlot, cx: number, cy: number, d: number): void => {
      const el = this.seals[slot];
      el.style.display = "";
      el.style.setProperty("--d", `${Math.round(d)}px`);
      el.style.left = `${Math.round(cx - d / 2)}px`;
      el.style.top = `${Math.round(cy - d / 2)}px`;
      this.geom.set(slot, { cx, cy, r: d / 2 });
    };

    const touch = isTouchMode();
    this.root.classList.toggle("tc", touch);
    this.root.classList.toggle("pc", !touch);
    if (touch) {
      const l = hudLayout();
      const g = touchDockGeom(W, H, l, touchScale);
      for (const p of DOCK_POSITIONS) {
        const q = g.pos[p];
        place(l.slots[p], q.cx, q.cy, q.d);
      }
      this.hitPad = TOUCH_HIT_PAD * g.u;
      let left = W;
      for (const p of DOCK_POSITIONS) left = Math.min(left, g.pos[p].cx - g.pos[p].d / 2);
      document.documentElement.style.setProperty("--nst-dock-l", `${Math.round(W - left)}px`);
    } else {
      const u = Math.min(1.15, Math.max(0.8, H / 760), W / 1100);
      const ax = W - 22 * u - (PC_ATTACK / 2) * u;
      const ay = H - 30 * u - (PC_ATTACK / 2) * u;
      place("attack", ax, ay, PC_ATTACK * u);
      const cy = H - 30 * u - (PC_SMALL / 2) * u;
      let cx = ax - (PC_ATTACK / 2 + PC_GAP + PC_SMALL / 2) * u;
      for (let i = PC_ROW.length - 1; i >= 0; i--) {
        place(PC_ROW[i]!, cx, cy, PC_SMALL * u);
        cx -= (PC_SMALL + PC_GAP) * u;
      }
      place("ultimate", ax, ay - (PC_ATTACK / 2 + 26 + PC_ULT / 2) * u, PC_ULT * u);
      this.hitPad = 0;
    }
    this.root.style.setProperty("--hit", `${Math.round(this.hitPad)}px`);
  }

  private setCd(el: HTMLElement, frac: number, text: string): void {
    const parts = this.parts.get(el);
    if (!parts) return;
    const q = Math.round(Math.min(1, Math.max(0, frac)) * 240) / 240;
    this.setVar(parts.cd, parts.key, "--cd", q.toFixed(4));
    this.setText(parts.cdt, text);
  }

  private setVar(el: HTMLElement | SVGElement, key: string, name: string, value: string): void {
    if (this.vars.get(key) === value) return;
    this.vars.set(key, value);
    el.style.setProperty(name, value);
  }

  private setText(el: HTMLElement | null, text: string): void {
    if (!el || this.cdText.get(el) === text) return;
    this.cdText.set(el, text);
    el.textContent = text;
  }

  private toggle(el: HTMLElement, cls: string, on: boolean): void {
    if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
  }

  private flash(el: HTMLElement): void {
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
    el.querySelector(".nst-seal-sweep")?.remove();
    const sw = document.createElement("i");
    sw.className = "nst-seal-sweep";
    el.appendChild(sw);
    window.setTimeout(() => sw.remove(), 700);
  }
}

const docks = new WeakMap<HTMLElement, SkillDock>();

export function acquireSkillDock(uiRoot: HTMLElement): SkillDock {
  let dock = docks.get(uiRoot);
  if (!dock) {
    dock = new SkillDock(uiRoot);
    docks.set(uiRoot, dock);
  }
  dock.refs++;
  return dock;
}

export function releaseSkillDock(uiRoot: HTMLElement, dock: SkillDock): void {
  dock.refs--;
  if (dock.refs <= 0 && docks.get(uiRoot) === dock) {
    dock.dispose();
    docks.delete(uiRoot);
  }
}
