export function reducedMotion(): boolean {
  if (typeof document === "undefined") return true;
  if (document.documentElement.classList.contains("still")) return true;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const EASE_BACK = "cubic-bezier(0.2, 1.5, 0.4, 1)";
export const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
export const EASE_IN = "cubic-bezier(0.55, 0, 0.9, 0.4)";

function play(el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation | null {
  if (!(el instanceof HTMLElement || el instanceof SVGElement) || reducedMotion()) return null;
  try {
    return el.animate(frames, opts);
  } catch {
    return null;
  }
}

export interface PunchOpts {
  scale?: number;
  ms?: number;
  delay?: number;
  rot?: number;
}

export function punch(el: Element, o: PunchOpts = {}): Animation | null {
  const s = o.scale ?? 1.28;
  const r = o.rot ?? 0;
  return play(
    el,
    [
      { scale: String(s), rotate: `${r}deg` },
      { scale: String(1 - (s - 1) * 0.22), rotate: `${-r * 0.4}deg`, offset: 0.45 },
      { scale: "1", rotate: "0deg" },
    ],
    { duration: o.ms ?? 360, delay: o.delay ?? 0, easing: "ease-out" },
  );
}

export interface ShakeOpts {
  amp?: number;
  ms?: number;
  delay?: number;
  beats?: number;
}

export function shake(el: Element, o: ShakeOpts = {}): Animation | null {
  const amp = o.amp ?? 6;
  const beats = o.beats ?? 9;
  const frames: Keyframe[] = [];
  for (let i = 0; i < beats; i++) {
    const k = 1 - i / beats;
    const a = amp * k * k;
    const x = (Math.random() * 2 - 1) * a;
    const y = (Math.random() * 2 - 1) * a * 0.6;
    frames.push({ translate: `${x.toFixed(1)}px ${y.toFixed(1)}px` });
  }
  frames.push({ translate: "0px 0px" });
  return play(el, frames, { duration: o.ms ?? 380, delay: o.delay ?? 0, easing: "linear" });
}

export interface SlamOpts {
  from?: number;
  rot?: number;
  ms?: number;
  delay?: number;
  blur?: boolean;
}

export function slam(el: Element, o: SlamOpts = {}): Animation | null {
  const from = o.from ?? 2.4;
  const rot = o.rot ?? 0;
  const blur = o.blur !== false;
  return play(
    el,
    [
      { scale: String(from), rotate: `${rot - 8}deg`, opacity: 0, filter: blur ? "blur(8px)" : "none" },
      { scale: "0.9", rotate: `${rot}deg`, opacity: 1, filter: "blur(0px)", offset: 0.55, easing: "ease-out" },
      { scale: "1.04", rotate: `${rot}deg`, offset: 0.78 },
      { scale: "1", rotate: `${rot}deg`, opacity: 1, filter: "blur(0px)" },
    ],
    { duration: o.ms ?? 420, delay: o.delay ?? 0, easing: EASE_IN, fill: "backwards" },
  );
}

export function popIn(el: Element, delay = 0, ms = 380, from = 0.3): Animation | null {
  return play(
    el,
    [
      { scale: String(from), opacity: 0 },
      { scale: "1.12", opacity: 1, offset: 0.6 },
      { scale: "1", opacity: 1 },
    ],
    { duration: ms, delay, easing: "ease-out", fill: "backwards" },
  );
}

export function riseIn(el: Element, delay = 0, ms = 320, dy = 10): Animation | null {
  return play(
    el,
    [
      { translate: `0 ${dy}px`, opacity: 0 },
      { translate: "0 0", opacity: 1 },
    ],
    { duration: ms, delay, easing: EASE_OUT, fill: "backwards" },
  );
}

export interface CountOpts {
  from?: number;
  ms?: number;
  delay?: number;
  fmt?: (v: number) => string;
  done?: () => void;
}

export function countUp(el: HTMLElement, to: number, o: CountOpts = {}): () => void {
  const fmt = o.fmt ?? ((v: number) => String(Math.round(v)));
  const from = o.from ?? 0;
  const ms = o.ms ?? 900;
  if (reducedMotion() || ms <= 0 || from === to) {
    el.textContent = fmt(to);
    o.done?.();
    return () => {};
  }
  el.textContent = fmt(from);
  let raf = 0;
  let start = -1;
  const delay = o.delay ?? 0;
  const step = (now: number): void => {
    if (!el.isConnected) return;
    if (start < 0) start = now + delay;
    const k = Math.max(0, Math.min(1, (now - start) / ms));
    const e = 1 - (1 - k) ** 3;
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) raf = requestAnimationFrame(step);
    else o.done?.();
  };
  raf = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(raf);
    if (el.isConnected) el.textContent = fmt(to);
  };
}

let layer: HTMLDivElement | null = null;

export function juiceLayer(): HTMLDivElement {
  if (layer && layer.isConnected) return layer;
  layer = document.createElement("div");
  layer.className = "nst-juice";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);
  return layer;
}

export interface FloatOpts {
  color?: string;
  cls?: string;
  rise?: number;
  ms?: number;
  delay?: number;
}

export function floatText(at: Element | { x: number; y: number }, text: string, o: FloatOpts = {}): void {
  if (reducedMotion()) return;
  const p = "x" in at ? at : centerOf(at);
  if (!p) return;
  const el = document.createElement("div");
  el.className = `nst-juice-float${o.cls ? ` ${o.cls}` : ""}`;
  el.textContent = text;
  if (o.color) el.style.setProperty("--fc", o.color);
  el.style.left = `${Math.round(p.x)}px`;
  el.style.top = `${Math.round(p.y)}px`;
  juiceLayer().appendChild(el);
  const rise = o.rise ?? 42;
  const a = el.animate(
    [
      { translate: "-50% -50%", scale: "0.6", opacity: 0 },
      { translate: `-50% calc(-50% - ${rise * 0.35}px)`, scale: "1.15", opacity: 1, offset: 0.18 },
      { translate: `-50% calc(-50% - ${rise * 0.7}px)`, scale: "1", opacity: 1, offset: 0.6 },
      { translate: `-50% calc(-50% - ${rise}px)`, scale: "0.95", opacity: 0 },
    ],
    { duration: o.ms ?? 950, delay: o.delay ?? 0, easing: "ease-out", fill: "both" },
  );
  a.onfinish = () => el.remove();
  a.oncancel = () => el.remove();
}

export interface FlyOpts {
  color?: string;
  ms?: number;
  arc?: number;
  endScale?: number;
  done?: () => void;
}

export function flyTo(from: Element, to: Element | null, o: FlyOpts = {}): void {
  const a = centerOf(from);
  const b = to ? centerOf(to) : null;
  if (reducedMotion() || !a || !b) {
    o.done?.();
    return;
  }
  const r = from.getBoundingClientRect();
  const size = Math.max(24, Math.min(r.width, r.height));
  const el = document.createElement("div");
  el.className = "nst-juice-fly";
  el.innerHTML = from.innerHTML;
  el.style.width = el.style.height = `${Math.round(size)}px`;
  el.style.left = `${Math.round(a.x - size / 2)}px`;
  el.style.top = `${Math.round(a.y - size / 2)}px`;
  if (o.color) el.style.setProperty("--fc", o.color);
  juiceLayer().appendChild(el);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const arc = o.arc ?? 70;
  const end = o.endScale ?? 0.45;
  const anim = el.animate(
    [
      { translate: "0 0", scale: "1", opacity: 1 },
      { translate: `${(dx * 0.35).toFixed(0)}px ${(dy * 0.35 - arc).toFixed(0)}px`, scale: "1.15", opacity: 1, offset: 0.35 },
      { translate: `${dx.toFixed(0)}px ${dy.toFixed(0)}px`, scale: String(end), opacity: 0.9 },
    ],
    { duration: o.ms ?? 520, easing: "cubic-bezier(0.45, 0, 0.6, 1)", fill: "forwards" },
  );
  let landed = false;
  const land = (): void => {
    if (landed) return;
    landed = true;
    el.remove();
    o.done?.();
  };
  anim.onfinish = land;
  anim.oncancel = land;
}

export function flashScreen(color = "#fff", peak = 0.55, ms = 380): void {
  if (reducedMotion()) return;
  const el = document.createElement("div");
  el.className = "nst-juice-flash";
  el.style.background = color;
  juiceLayer().appendChild(el);
  const a = el.animate([{ opacity: peak }, { opacity: 0 }], { duration: ms, easing: "ease-out" });
  a.onfinish = () => el.remove();
  a.oncancel = () => el.remove();
}

export function centerOf(el: Element): { x: number; y: number } | null {
  if (!el.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export class Sequence {
  private timers: number[] = [];
  private anims: Animation[] = [];

  at(ms: number, fn: () => void): void {
    if (ms <= 0) {
      fn();
      return;
    }
    this.timers.push(window.setTimeout(fn, ms));
  }

  keep(a: Animation | null): Animation | null {
    if (a) this.anims.push(a);
    return a;
  }

  cancel(finish = true): void {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
    for (const a of this.anims) {
      try {
        if (finish) a.finish();
        else a.cancel();
      } catch {
        a.cancel();
      }
    }
    this.anims = [];
  }
}
