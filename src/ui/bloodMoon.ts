import "./bloodMoon.css";

const IN_MS = 560;
const OUT_MS = 200;
const timers = new WeakMap<Element, number>();

function reduced(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function bloodMoonFlash(x: number, y: number, size: number): void {
  if (reduced() || typeof document === "undefined") return;
  const fx = document.createElement("div");
  fx.className = "nst-bm";
  fx.setAttribute("aria-hidden", "true");
  fx.style.left = `${Math.round(x)}px`;
  fx.style.top = `${Math.round(y)}px`;
  fx.style.setProperty("--bm", `${Math.round(size)}px`);
  fx.innerHTML = `<i class="nst-bm-tint"></i><i class="nst-bm-ring"></i><i class="nst-bm-moon"></i>`;
  document.body.appendChild(fx);
  window.setTimeout(() => fx.remove(), IN_MS + 80);
}

function clear(el: HTMLElement): void {
  const t = timers.get(el);
  if (t !== undefined) window.clearTimeout(t);
  timers.delete(el);
  el.classList.remove("nst-bm-out");
}

export function moonIn(el: HTMLElement): void {
  clear(el);
  if (reduced()) return;
  const r = el.getBoundingClientRect();
  const s = Math.min(r.width, r.height);
  bloodMoonFlash(r.left + r.width / 2, r.top + r.height / 2, Math.max(120, Math.min(420, s * 0.55)));
}

export function moonOut(el: HTMLElement, onDone: () => void): void {
  clear(el);
  if (reduced()) return onDone();
  el.classList.add("nst-bm-out");
  timers.set(
    el,
    window.setTimeout(() => {
      timers.delete(el);
      onDone();
      el.classList.remove("nst-bm-out");
    }, OUT_MS),
  );
}

export function moonStop(el: HTMLElement): void {
  clear(el);
}
