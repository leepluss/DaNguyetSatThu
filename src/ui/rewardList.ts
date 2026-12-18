import type { RunPlayerState } from "../sim/run/runState";
import { t } from "./i18n";
import { categoryLabel, escapeHtml, getRewardDef, levelDotsHtml, rewardDesc, rewardIconHtml, rewardName } from "./runText";

export class RewardList {
  private readonly btn: HTMLButtonElement;
  private readonly count: HTMLElement;
  private readonly panel: HTMLDivElement;
  private readonly list: HTMLElement;
  private readonly titleEl: HTMLElement;
  private shown = false;
  private open = false;
  private key = "";
  private n = -1;
  private latest: RunPlayerState | null = null;
  private expanded = "";

  constructor(parent: HTMLElement) {
    this.btn = document.createElement("button");
    this.btn.type = "button";
    this.btn.className = "nst-rwlist-btn";
    this.btn.setAttribute("aria-label", t("run.list.title"));
    this.btn.innerHTML = `<span class="nst-rwlist-dot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="4.5" y="6" width="10" height="13" rx="2"/><path d="M8.5 3.5h9a2 2 0 0 1 2 2v12"/></svg><b></b></span><kbd class="nst-hkey" aria-hidden="true">Tab</kbd>`;
    this.btn.setAttribute("aria-keyshortcuts", "Tab");
    this.count = this.btn.querySelector("b") as HTMLElement;
    this.panel = document.createElement("div");
    this.panel.className = "nst-rwlist";
    this.panel.innerHTML = `<div class="nst-rwlist-title"></div><div class="nst-rwlist-items"></div>`;
    this.list = this.panel.querySelector(".nst-rwlist-items") as HTMLElement;
    this.titleEl = this.panel.querySelector(".nst-rwlist-title") as HTMLElement;
    this.titleEl.textContent = t("run.list.title");

    const stop = (e: Event): void => e.stopPropagation();
    this.btn.addEventListener("pointerdown", stop);
    this.panel.addEventListener("pointerdown", stop);
    this.panel.addEventListener("wheel", stop, { passive: true });
    this.btn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.setOpen(!this.open);
      this.btn.blur();
    });
    this.panel.addEventListener("click", (e) => {
      e.stopPropagation();
      const item = (e.target as HTMLElement).closest<HTMLElement>(".nst-rwlist-item");
      if (!item?.dataset.id) {
        this.setOpen(false);
        return;
      }
      this.expanded = this.expanded === item.dataset.id ? "" : item.dataset.id;
      for (const el of Array.from(this.list.children)) el.classList.toggle("open", (el as HTMLElement).dataset.id === this.expanded);
    });
    parent.append(this.btn, this.panel);
    window.addEventListener("keydown", this.onKey);
  }

  get anchor(): HTMLElement {
    return this.btn;
  }

  update(ps: RunPlayerState | null, allowed: boolean): void {
    this.latest = ps;
    const n = ps ? ps.order.length : 0;
    const show = allowed && n > 0;
    if (show !== this.shown) {
      this.shown = show;
      this.btn.classList.toggle("on", show);
      if (!show) this.setOpen(false);
    }
    if (n !== this.n) {
      this.n = n;
      this.count.textContent = String(n);
    }
    if (this.open) this.render();
  }

  relang(): void {
    this.titleEl.textContent = t("run.list.title");
    this.btn.setAttribute("aria-label", t("run.list.title"));
    this.key = "";
    if (this.open) this.render();
  }

  close(): void {
    this.setOpen(false);
  }

  reset(): void {
    this.setOpen(false);
    this.key = "";
    this.expanded = "";
    this.list.innerHTML = "";
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKey);
    document.removeEventListener("pointerdown", this.onOutside, { capture: true });
    this.btn.remove();
    this.panel.remove();
  }

  private render(): void {
    const ps = this.latest;
    if (!ps) return;
    const key = ps.order.map((id) => `${id}:${ps.rewards[id] ?? 0}`).join("|");
    if (key === this.key) return;
    this.key = key;
    let html = "";
    for (let i = ps.order.length - 1; i >= 0; i--) {
      const id = ps.order[i]!;
      const def = getRewardDef(id);
      const lv = ps.rewards[id] ?? 1;
      const cat = def?.category ?? "stat";
      html += `<div class="nst-rwlist-item cat-${cat}${id === this.expanded ? " open" : ""}" data-id="${escapeHtml(id)}">${rewardIconHtml(id, "sm")}
        <div class="nst-rwlist-body"><div class="nst-rwlist-head"><b>${escapeHtml(rewardName(def, id))}</b>
        ${def?.instant ? "" : levelDotsHtml(lv, lv, def?.maxLevel ?? 3)}<span class="nst-rwlist-cat">${categoryLabel(cat)}</span></div>
        <div class="nst-rwlist-desc">${escapeHtml(rewardDesc(def, lv))}</div></div></div>`;
    }
    this.list.innerHTML = html;
  }

  private setOpen(on: boolean): void {
    if (on && !this.shown) on = false;
    if (on === this.open) return;
    this.open = on;
    this.panel.classList.toggle("on", on);
    this.btn.classList.toggle("open", on);
    if (on) {
      this.render();
      document.addEventListener("pointerdown", this.onOutside, { capture: true });
    } else {
      document.removeEventListener("pointerdown", this.onOutside, { capture: true });
    }
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (!this.shown || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    const tab = e.code === "Tab";
    const tick = e.code === "Backquote" && !document.documentElement.classList.contains("nst-has-tune");
    if (!tab && !tick) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
    if (document.querySelector(".nst-run-set .nst-camp-screen.on")) return;
    e.preventDefault();
    this.setOpen(!this.open);
  };

  private readonly onOutside = (e: PointerEvent): void => {
    const t = e.target as Node | null;
    if (t && (this.panel.contains(t) || this.btn.contains(t))) return;
    this.setOpen(false);
  };
}
