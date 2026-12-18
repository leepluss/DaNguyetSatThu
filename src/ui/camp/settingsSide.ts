import { CHAPTERS } from "../../data/chapters";
import { STAGES } from "../../data/stages";
import type { MetaApi } from "../../meta/types";
import { registerStrings, t } from "../i18n";
import { GLYPH } from "../icons";
import { chapterName, escapeHtml, groupNumber } from "../runText";
import { mountHeroAvatar } from "../storyText";
import { CAMP_ICONS } from "./campIcons";

registerStrings("vi", { "set.side.hunt": "Hành trình" });
registerStrings("en", { "set.side.hunt": "Journey" });

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
const GAP = 10;
const MIN_W = 290;
const MAX_W = 400;

export interface SettingsSide {
  refresh(): void;
  dispose(): void;
}

export function createSettingsSide(root: HTMLElement, panel: HTMLElement, meta: MetaApi): SettingsSide {
  const el = document.createElement("aside");
  el.className = "nst-set-side";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<div class="nst-set-side-hero"><span class="nst-set-side-ava"></span>
      <div class="nst-set-side-id"><b></b><span class="nst-set-side-pw">${CAMP_ICONS.power}<em></em></span></div>
      <span class="nst-set-side-moon"><svg viewBox="0 0 48 48">${GLYPH.moon}</svg></span></div>
    <div class="nst-set-side-cap"></div>
    <div class="nst-set-side-chs"></div>`;
  root.appendChild(el);
  mountHeroAvatar(el.querySelector(".nst-set-side-ava") as HTMLElement);
  const nameEl = el.querySelector(".nst-set-side-id b") as HTMLElement;
  const pwEl = el.querySelector(".nst-set-side-pw em") as HTMLElement;
  const capEl = el.querySelector(".nst-set-side-cap") as HTMLElement;
  const chsEl = el.querySelector(".nst-set-side-chs") as HTMLElement;
  let html = "";

  const fit = (): void => {
    const room = panel.offsetLeft - GAP * 3;
    const w = Math.min(MAX_W, room);
    const ok = panel.offsetWidth > 0 && w >= MIN_W;
    if (ok) el.style.width = `${Math.floor(w)}px`;
    el.classList.toggle("fit", ok && el.offsetHeight <= root.clientHeight - GAP * 2);
  };

  function refresh(): void {
    nameEl.textContent = t("camp.hero");
    pwEl.textContent = groupNumber(meta.power());
    capEl.textContent = t("set.side.hunt");
    const d = meta.data;
    const rows = CHAPTERS.map((ch, i) => {
      let got = 0;
      let total = 0;
      for (const id of ch.stages) {
        total += STAGES[id]?.stars.length ?? 0;
        got += d.stages[id]?.stars.filter(Boolean).length ?? 0;
      }
      const pct = total > 0 ? Math.round((got / total) * 100) : 0;
      const full = total > 0 && got >= total;
      return `<div class="nst-set-side-ch t-${ch.theme}${full ? " full" : ""}" style="--p:${pct}%;--i:${i}">
        <i>${ROMAN[i] ?? ch.id}</i><span>${escapeHtml(chapterName(ch.id))}</span>
        <u><s></s></u><b><svg viewBox="0 0 48 48">${GLYPH.badge}</svg>${got}/${total}</b></div>`;
    }).join("");
    if (rows !== html) {
      html = rows;
      chsEl.innerHTML = rows;
    }
    fit();
  }

  const ro = new ResizeObserver(fit);
  ro.observe(panel);
  ro.observe(root);
  window.addEventListener("resize", fit);

  return {
    refresh,
    dispose(): void {
      ro.disconnect();
      window.removeEventListener("resize", fit);
      el.remove();
    },
  };
}
