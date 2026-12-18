import type { DockSlot } from "./skillDock";

export type DockPos = "center" | "lu" | "ld" | "ru" | "rd" | "top";
export const DOCK_POSITIONS: readonly DockPos[] = ["center", "lu", "ld", "ru", "rd", "top"];

export interface HudLayout {
  stickX: number;
  stickY: number;
  stickSize: number;
  btnX: number;
  btnY: number;
  slots: Record<DockPos, DockSlot>;
}

export type HudLevelKey = "stickX" | "stickY" | "stickSize" | "btnX" | "btnY";
export const HUD_LEVEL_MAX = 10;

const STORE = "nst.hudLayout";
const ALL_SLOTS: readonly DockSlot[] = ["attack", "dash", "skill1", "skill2", "skill3", "ultimate"];

export function defaultHudLayout(): HudLayout {
  return {
    stickX: 2,
    stickY: 2,
    stickSize: 5,
    btnX: 1,
    btnY: 1,
    slots: { center: "attack", lu: "skill1", ld: "skill2", ru: "skill3", rd: "dash", top: "ultimate" },
  };
}

const level = (v: unknown, d: number): number => {
  const n = typeof v === "number" ? Math.round(v) : Number.NaN;
  return Number.isFinite(n) ? Math.max(0, Math.min(HUD_LEVEL_MAX, n)) : d;
};

export function healHudLayout(raw: unknown): HudLayout {
  const d = defaultHudLayout();
  if (!raw || typeof raw !== "object") return d;
  const x = raw as Partial<Record<keyof HudLayout, unknown>>;
  const out: HudLayout = {
    stickX: level(x.stickX, d.stickX),
    stickY: level(x.stickY, d.stickY),
    stickSize: level(x.stickSize, d.stickSize),
    btnX: level(x.btnX, d.btnX),
    btnY: level(x.btnY, d.btnY),
    slots: d.slots,
  };
  const s = x.slots as Partial<Record<DockPos, unknown>> | undefined;
  if (s && typeof s === "object") {
    const vals = DOCK_POSITIONS.map((p) => s[p]);
    const ok = vals.every((v) => typeof v === "string" && (ALL_SLOTS as readonly string[]).includes(v)) && new Set(vals).size === ALL_SLOTS.length;
    if (ok) out.slots = Object.fromEntries(DOCK_POSITIONS.map((p) => [p, s[p]])) as Record<DockPos, DockSlot>;
  }
  return out;
}

let current: HudLayout | null = null;
const listeners = new Set<(l: Readonly<HudLayout>) => void>();

export function hudLayout(): Readonly<HudLayout> {
  if (!current) {
    let raw: unknown = null;
    try {
      raw = JSON.parse(localStorage.getItem(STORE) ?? "null");
    } catch {
      raw = null;
    }
    current = healHudLayout(raw);
  }
  return current;
}

function commit(next: HudLayout): void {
  current = healHudLayout(next);
  try {
    localStorage.setItem(STORE, JSON.stringify(current));
  } catch {
  }
  for (const fn of Array.from(listeners)) fn(current);
}

export function setHudLevel(key: HudLevelKey, v: number): void {
  const cur = hudLayout();
  if (cur[key] === level(v, cur[key])) return;
  commit({ ...cur, slots: { ...cur.slots }, [key]: v });
}

export function swapHudSlots(a: DockPos, b: DockPos): void {
  if (a === b) return;
  const cur = hudLayout();
  const slots = { ...cur.slots };
  const t = slots[a];
  slots[a] = slots[b];
  slots[b] = t;
  commit({ ...cur, slots });
}

export function resetHudLayout(): void {
  commit(defaultHudLayout());
}

export function onHudLayout(fn: (l: Readonly<HudLayout>) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function posOfSlot(l: Readonly<HudLayout>, slot: DockSlot): DockPos {
  return DOCK_POSITIONS.find((p) => l.slots[p] === slot) ?? "center";
}

export const POS_GEOM: Readonly<Record<DockPos, { x: number; y: number; d: number }>> = {
  center: { x: 0, y: 0, d: 84 },
  lu: { x: -84, y: -38, d: 60 },
  ld: { x: -84, y: 48, d: 60 },
  ru: { x: 72, y: -38, d: 60 },
  rd: { x: 72, y: 48, d: 60 },
  top: { x: 72, y: -130, d: 62 },
};
const EXT_RIGHT = 104;
const EXT_BOTTOM = 80;
const EXT_LEFT = 116;
const EXT_TOP = 163;
const MAX_H_FRAC = 0.7;
const MAX_W_FRAC = 0.46;

export interface DockGeom {
  u: number;
  pos: Record<DockPos, { cx: number; cy: number; d: number }>;
}

export function touchDockGeom(W: number, H: number, l: Readonly<HudLayout>, scale: number): DockGeom {
  const s = Math.min(1.3, Math.max(0.78, Math.min(W, H) / 390)) * scale;
  const u = Math.min(s, (H * MAX_H_FRAC) / (EXT_TOP + EXT_BOTTOM), (W * MAX_W_FRAC) / (EXT_LEFT + EXT_RIGHT));
  const mx = 8 + l.btnX * W * 0.022;
  const my = 6 + l.btnY * H * 0.028;
  const ax = Math.max(EXT_LEFT * u + 4, W - mx - EXT_RIGHT * u);
  const ay = Math.max(EXT_TOP * u + 4, H - my - EXT_BOTTOM * u);
  const pos = {} as DockGeom["pos"];
  for (const p of DOCK_POSITIONS) {
    const g = POS_GEOM[p];
    pos[p] = { cx: ax + g.x * u, cy: ay + g.y * u, d: g.d * u };
  }
  return { u, pos };
}

export const STICK_RADIUS = 48;

export function stickGeom(W: number, H: number, l: Readonly<HudLayout>): { x: number; y: number; r: number; k: number } {
  const s = Math.min(1.3, Math.max(0.8, Math.min(W, H) / 390));
  const k = s * (0.7 + l.stickSize * 0.06);
  const r = STICK_RADIUS * k;
  const zoneW = W / 2;
  const x = Math.min(zoneW - r, 18 + r * 1.3 + l.stickX * zoneW * 0.06);
  const y = Math.max(r + 8, H - (14 + r * 1.3 + l.stickY * H * 0.045));
  return { x, y, r, k };
}
