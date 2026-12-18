import type { PresentationContext } from "../../game/context";
import { MAX_PLAYERS } from "../../net/types";
import { setText } from "../camp/screenFrame";
import { t } from "../i18n";
import { esc, memberName, playerColor } from "./util";

export interface CoopCampStrip {
  sortieLocked(): boolean;
  refresh(): void;
  dispose(): void;
}

export function createCoopCampStrip(
  ctx: PresentationContext,
  parts: { shell: HTMLElement; coopBtn: HTMLElement; sortieBtn: HTMLElement; sortieLabel: () => string },
): CoopCampStrip {
  const badge = document.createElement("b");
  badge.className = "nst-coop-badge";
  parts.coopBtn.appendChild(badge);
  const strip = document.createElement("div");
  strip.className = "nst-coop-strip";
  parts.shell.appendChild(strip);
  const sortieLabel = parts.sortieBtn.querySelector(".nst-camp-rbtn-label") as HTMLElement;
  let last = "";

  const locked = (): boolean => ctx.coop.state.role === "client" && ctx.coop.state.status !== "idle";

  function render(): void {
    const st = ctx.coop.state;
    const n = st.status === "idle" ? 0 : st.members.length;
    setText(badge, n > 0 ? `${n}/${MAX_PLAYERS}` : "");
    badge.classList.toggle("on", n > 0);
    parts.coopBtn.classList.toggle("in-room", n > 0);
    if (n > 0) parts.coopBtn.setAttribute("aria-label", `${t("camp.coop")}, ${t("coop.badge", { n })}`);
    let html = "";
    if (n > 0) {
      for (const m of st.members) {
        const tag = m.playerId === 0 ? `<em>${esc(t("coop.host"))}</em>` : m.local ? `<em>${esc(t("coop.you"))}</em>` : "";
        html += `<span class="nst-coop-strip-row${m.local ? " local" : ""}" style="--pc:${playerColor(m.playerId)}"><i></i><span>${esc(memberName(m))}</span>${tag}</span>`;
      }
    }
    if (html !== last) {
      last = html;
      strip.innerHTML = html;
    }
    strip.classList.toggle("on", n > 0);
    const lock = locked();
    parts.sortieBtn.classList.toggle("nst-coop-locked", lock);
    setText(sortieLabel, lock ? t("coop.waitHost") : parts.sortieLabel());
    parts.sortieBtn.setAttribute("aria-label", lock ? t("coop.waitHost") : parts.sortieLabel());
  }

  let bound = ctx.coop;
  let offCoop = bound.onChange(render);
  const offMode = ctx.app.onMode((m) => {
    if (m !== "camp") return;
    if (bound !== ctx.coop) {
      offCoop();
      bound = ctx.coop;
      offCoop = bound.onChange(render);
    }
    render();
  });
  render();

  return {
    sortieLocked: locked,
    refresh: render,
    dispose(): void {
      offCoop();
      offMode();
      badge.remove();
      strip.remove();
    },
  };
}
