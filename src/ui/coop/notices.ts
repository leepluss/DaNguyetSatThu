import "./coop.css";
import type { PresentationContext } from "../../game/context";
import { t } from "../i18n";

const LIFE_MS = 3200;
const MAX_ROWS = 3;

export interface CoopNotices {
  show(text: string, bad?: boolean): void;
  dispose(): void;
}

const BAD_NOTICES = new Set(["coop.notice.hostLeft", "coop.notice.kicked", "coop.notice.startFail"]);

export function createCoopNotices(ctx: PresentationContext): CoopNotices {
  const root = document.createElement("div");
  root.className = "nst-camp-theme nst-coop-notes";
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");
  ctx.uiRoot.appendChild(root);
  const timers = new Set<number>();

  function show(text: string, bad = false): void {
    for (const el of Array.from(root.children) as HTMLElement[]) {
      if (el.textContent === text && !el.classList.contains("out")) el.remove();
    }
    const row = document.createElement("div");
    row.className = `nst-coop-note${bad ? " bad" : ""}`;
    row.textContent = text;
    root.appendChild(row);
    while (root.children.length > MAX_ROWS) root.firstElementChild?.remove();
    const id = window.setTimeout(() => {
      timers.delete(id);
      row.classList.add("out");
      const id2 = window.setTimeout(() => {
        timers.delete(id2);
        row.remove();
      }, 300);
      timers.add(id2);
    }, LIFE_MS);
    timers.add(id);
  }

  const onNotice = (key: string, params?: Record<string, string | number>): void => {
    const p: Record<string, string | number> = { ...params };
    if (typeof p.name === "string" && !p.name.trim()) p.name = t("coop.player", { n: Number(p.playerId ?? 0) + 1 });
    show(t(key, p), BAD_NOTICES.has(key));
  };
  let bound = ctx.coop;
  let off = bound.onNotice(onNotice);
  const offMode = ctx.app.onMode(() => {
    if (bound === ctx.coop) return;
    off();
    bound = ctx.coop;
    off = bound.onNotice(onNotice);
  });

  return {
    show,
    dispose(): void {
      off();
      offMode();
      for (const id of timers) window.clearTimeout(id);
      root.remove();
    },
  };
}
