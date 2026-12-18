import "./uiFeedback.css";
import { playUiHover, playUiPress, uiSoundRecent } from "../audio/index";
import type { UiSynthKind } from "../audio/uiSynth";

const TARGET = "button, [role='button'], [role='tab'], .nst-hl-btn, a[href]";
const SKIP = ".nst-dock, .nst-stick-zone, [data-sfx='off']";
const BACK = ".nst-camp-close, .nst-eq-close, .nst-eq-dclose, [data-c='no'], [data-act='close'], [data-act='dataClose'], [data-act='back'], .ghost.back";
const BIG = ".nst-camp-btn.primary, .nst-camp-btn.danger, .nst-set-resume, .nst-mm-btn, .nst-rs-acts .nst-btn, [data-c='yes'], .nst-camp-fire";
const TAB = "[role='tab'], .nst-set-tab, .nst-camp-seg button, .nst-eq-tab, .nst-hl-toggle";
const LOCKED = ".dim, .locked, .lock";
const SPARKS = 7;
const RIM_CHILD = ".nst-camp-rbtn-disc, .nst-camp-fire-ring, .nst-npc-face, .nst-st-chdisc";
const RIM_DISC = "[class*='disc'], .nst-eq-orb";

type Tone = "back" | "big" | "tab" | "base";

let installed = false;

interface Hit {
  el: HTMLElement;
  locked: boolean;
}

function target(e: Event): Hit | null {
  const el = (e.target as Element | null)?.closest?.<HTMLElement>(TARGET) ?? null;
  if (!el || el.closest(SKIP)) return null;
  const locked = (el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true" || el.matches(LOCKED);
  return { el, locked };
}

function kindOf(el: HTMLElement): { sound: UiSynthKind; vol: number; tone: Tone } {
  if (el.matches(BACK)) return { sound: "back", vol: 0.9, tone: "back" };
  if (el.matches(BIG)) return { sound: "confirm", vol: 0.85, tone: "big" };
  if (el.matches(TAB)) return { sound: "tab", vol: 0.8, tone: "tab" };
  return { sound: "press", vol: 0.85, tone: "base" };
}

function reduced(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function burst(x: number, y: number, tone: string): void {
  if (reduced()) return;
  const fx = document.createElement("div");
  fx.className = `nst-fx-burst t-${tone}`;
  fx.style.left = `${Math.round(x)}px`;
  fx.style.top = `${Math.round(y)}px`;
  const rot = Math.random() * 360;
  let html = "<b></b>";
  for (let i = 0; i < SPARKS; i++) html += `<i style="--a:${(rot + (360 / SPARKS) * i).toFixed(1)}deg;--d:${(18 + Math.random() * 14).toFixed(1)}px"></i>`;
  fx.innerHTML = html;
  document.body.appendChild(fx);
  window.setTimeout(() => fx.remove(), 560);
}

function rimTarget(el: HTMLElement): HTMLElement {
  const fixed = el.querySelector<HTMLElement>(RIM_CHILD);
  if (fixed) return fixed;
  const disc = el.querySelector<HTMLElement>(RIM_DISC);
  if (!disc) return el;
  const w = el.getBoundingClientRect().width;
  const d = disc.getBoundingClientRect().width;
  return d >= 4 && d >= w * 0.5 ? disc : el;
}

function createRim(): { show(el: HTMLElement, tone: Tone): void; hide(): void } {
  const rim = document.createElement("div");
  rim.className = "nst-fx-rim";
  rim.setAttribute("aria-hidden", "true");
  rim.innerHTML = `<span class="nst-fx-rim-in"><i></i></span>`;
  let cur: HTMLElement | null = null;
  let raf = 0;
  const place = (): void => {
    if (!cur) return;
    if (!cur.isConnected) return hide();
    const r = cur.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return hide();
    rim.style.transform = `translate(${r.left.toFixed(1)}px, ${r.top.toFixed(1)}px)`;
    rim.style.width = `${r.width.toFixed(1)}px`;
    rim.style.height = `${r.height.toFixed(1)}px`;
    raf = requestAnimationFrame(place);
  };
  const hide = (): void => {
    cur = null;
    cancelAnimationFrame(raf);
    rim.classList.remove("on");
  };
  return {
    show(el: HTMLElement, tone: Tone): void {
      if (!rim.isConnected) document.body.appendChild(rim);
      cancelAnimationFrame(raf);
      cur = rimTarget(el);
      const cs = getComputedStyle(cur);
      rim.style.borderRadius = cs.borderRadius;
      rim.style.clipPath = cs.clipPath === "none" ? "" : cs.clipPath;
      rim.className = `nst-fx-rim t-${tone}`;
      void rim.offsetWidth;
      rim.classList.add("on");
      place();
    },
    hide,
  };
}

export function installUiFeedback(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  let hovered: HTMLElement | null = null;
  let lastHover = 0;
  const rim = createRim();

  document.addEventListener(
    "pointerover",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const hit = target(e);
      const el = hit?.el ?? null;
      if (el === hovered) return;
      hovered = el;
      if (!hit || !el) return rim.hide();
      const k = kindOf(el);
      if (hit.locked) rim.hide();
      else if (!reduced()) rim.show(el, k.tone);
      const now = performance.now();
      if (now - lastHover < 45) return;
      lastHover = now;
      playUiHover(hit.locked ? 0.45 : k.tone === "big" ? 1 : 0.8);
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    "pointerout",
    (e) => {
      if (e.pointerType !== "mouse" || !hovered) return;
      const to = e.relatedTarget as Node | null;
      if (to && hovered.contains(to)) return;
      hovered = null;
      rim.hide();
    },
    { capture: true, passive: true },
  );
  window.addEventListener("blur", () => {
    hovered = null;
    rim.hide();
  });

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button > 0) return;
      const hit = target(e);
      if (!hit) return;
      const { el, locked } = hit;
      if (locked) {
        playUiPress("error", 0.8);
        if (!reduced() && typeof el.animate === "function") {
          el.animate([{ translate: "0 0" }, { translate: "-4px 0" }, { translate: "4px 0" }, { translate: "-2px 0" }, { translate: "0 0" }], { duration: 240, easing: "ease-out" });
        }
        return;
      }
      const k = kindOf(el);
      playUiPress(k.sound, k.vol);
      if (reduced() || typeof el.animate !== "function") return;
      el.animate([{ scale: "1" }, { scale: "0.94", offset: 0.35 }, { scale: "1.02", offset: 0.7 }, { scale: "1" }], { duration: 240, easing: "ease-out" });
    },
    { capture: true, passive: true },
  );

  document.addEventListener(
    "click",
    (e) => {
      const hit = target(e);
      if (!hit || hit.locked) return;
      const { el } = hit;
      const k = kindOf(el);
      if (e.detail === 0 && !uiSoundRecent(90)) playUiPress(k.sound, k.vol);
      let x = e.clientX;
      let y = e.clientY;
      if (e.detail === 0 || (x === 0 && y === 0)) {
        const r = el.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
      burst(x, y, k.tone);
    },
    { capture: true },
  );
}
