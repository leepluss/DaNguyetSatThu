export interface BoxSize {
  readonly w: number;
  readonly h: number;
}

interface Slot {
  w: number;
  h: number;
}

const boxes = new WeakMap<Element, Slot>();
let observer: ResizeObserver | null = null;

function measure(el: HTMLElement, s: Slot): void {
  s.w = el.clientWidth;
  s.h = el.clientHeight;
}

export function boxSize(el: HTMLElement): BoxSize {
  let s = boxes.get(el);
  if (s) return s;
  s = { w: 0, h: 0 };
  measure(el, s);
  if (typeof ResizeObserver === "undefined") return s;
  boxes.set(el, s);
  observer ??= new ResizeObserver((entries) => {
    for (const en of entries) {
      const slot = boxes.get(en.target);
      if (slot) measure(en.target as HTMLElement, slot);
    }
  });
  observer.observe(el);
  return s;
}

export function forgetBox(el: HTMLElement): void {
  if (!boxes.delete(el)) return;
  observer?.unobserve(el);
}
