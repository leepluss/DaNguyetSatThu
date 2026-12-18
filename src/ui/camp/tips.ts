export interface Tips {
  hide(): void;
  dispose(): void;
}

export function attachTips(root: HTMLElement): Tips {
  const tip = document.createElement("div");
  tip.className = "nst-ftip";
  tip.setAttribute("role", "tooltip");
  root.appendChild(tip);
  let cur: HTMLElement | null = null;

  const place = (): void => {
    if (!cur || !cur.isConnected) return hide();
    const r = cur.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    const x = Math.max(6, Math.min(rr.width - tw - 6, r.left + r.width / 2 - tw / 2 - rr.left));
    let y = r.top - rr.top - th - 8;
    let below = false;
    if (y < 6) {
      y = r.bottom - rr.top + 8;
      below = true;
    }
    tip.classList.toggle("below", below);
    tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  const show = (el: HTMLElement): void => {
    cur = el;
    tip.innerHTML = el.dataset.tip ?? "";
    tip.classList.add("on");
    place();
  };
  const hide = (): void => {
    cur = null;
    tip.classList.remove("on");
  };
  const target = (e: Event): HTMLElement | null => (e.target as HTMLElement | null)?.closest?.<HTMLElement>("[data-tip]") ?? null;

  const over = (e: PointerEvent): void => {
    if (e.pointerType !== "mouse") return;
    const el = target(e);
    if (el && el !== cur) show(el);
  };
  const out = (e: PointerEvent): void => {
    if (e.pointerType !== "mouse" || !cur) return;
    const to = e.relatedTarget as Node | null;
    if (to && cur.contains(to)) return;
    hide();
  };
  const tap = (e: PointerEvent): void => {
    if (e.pointerType === "mouse") return;
    const el = target(e);
    if (!el) return hide();
    if (el === cur) hide();
    else show(el);
  };
  const focus = (e: FocusEvent): void => {
    const el = target(e);
    if (el && (el as HTMLElement).matches(":focus-visible")) show(el);
  };
  root.addEventListener("pointerover", over);
  root.addEventListener("pointerout", out);
  root.addEventListener("pointerup", tap);
  root.addEventListener("focusin", focus);
  root.addEventListener("focusout", hide);
  root.addEventListener("scroll", hide, { capture: true });
  return {
    hide,
    dispose(): void {
      hide();
      root.removeEventListener("pointerover", over);
      root.removeEventListener("pointerout", out);
      root.removeEventListener("pointerup", tap);
      root.removeEventListener("focusin", focus);
      root.removeEventListener("focusout", hide);
      root.removeEventListener("scroll", hide, { capture: true });
      tip.remove();
    },
  };
}
