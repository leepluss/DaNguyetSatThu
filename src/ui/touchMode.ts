type Listener = (touch: boolean) => void;

const MOUSE_MOVE_PX = 8;

let installed = false;
let touch = false;
let locked = false;
let refX = Number.NaN;
let refY = Number.NaN;
const listeners = new Set<Listener>();

function set(value: boolean): void {
  if (locked || value === touch) return;
  apply(value);
}

function apply(value: boolean): void {
  touch = value;
  refX = Number.NaN;
  refY = Number.NaN;
  document.documentElement.classList.toggle("nst-touch", touch);
  for (const fn of listeners) fn(touch);
}

export function isDesktopApp(): boolean {
  return typeof navigator !== "undefined" && /\bElectron\//.test(navigator.userAgent);
}

function initialTouch(): boolean {
  if (isDesktopApp()) return false;
  if (typeof matchMedia !== "function") return false;
  if (matchMedia("(any-pointer: fine)").matches) return false;
  return matchMedia("(pointer: coarse)").matches || matchMedia("(any-pointer: coarse)").matches;
}

function onPointerDown(e: PointerEvent): void {
  if (e.pointerType === "touch" || e.pointerType === "pen") set(true);
  else if (e.pointerType === "mouse") set(false);
}

function onPointerMove(e: PointerEvent): void {
  if (!touch || e.pointerType !== "mouse") return;
  if (Number.isNaN(refX)) {
    refX = e.screenX;
    refY = e.screenY;
    return;
  }
  if (Math.hypot(e.screenX - refX, e.screenY - refY) >= MOUSE_MOVE_PX) set(false);
}

const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Fn"]);

function onKeyDown(e: KeyboardEvent): void {
  if (!touch || e.repeat || e.isComposing) return;
  if (e.key === "Unidentified" || e.key === "Process" || e.keyCode === 229 || MODIFIER_KEYS.has(e.key)) return;
  const el = e.target as HTMLElement | null;
  if (el && (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
  set(false);
}

function install(): void {
  if (installed) return;
  installed = true;
  const params = new URLSearchParams(location.search);
  const forcePc = params.has("pc");
  const forceTouch = !forcePc && params.has("touch");
  apply(forceTouch ? true : forcePc ? false : initialTouch());
  locked = forcePc || forceTouch;
  if (locked) return;
  const opts = { capture: true, passive: true } as const;
  window.addEventListener("pointerdown", onPointerDown, opts);
  window.addEventListener("pointermove", onPointerMove, opts);
  window.addEventListener("keydown", onKeyDown, opts);
}

export function isTouchMode(): boolean {
  install();
  return touch;
}

export function onTouchModeChange(fn: Listener): () => void {
  install();
  listeners.add(fn);
  return () => listeners.delete(fn);
}
