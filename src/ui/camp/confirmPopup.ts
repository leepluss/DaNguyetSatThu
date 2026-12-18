import "./settings.css";
import { registerStrings, t } from "../i18n";
import { escapeHtml } from "../runText";
import { CAMP_ICONS } from "./campIcons";
import { playUiFx } from "../../audio/index";
import { moonIn, moonOut } from "../bloodMoon";

registerStrings("vi", {
  "pop.quitTitle": "Thoát game?",
  "pop.quitText": "Tiến trình đã được lưu tự động. Bạn có chắc muốn thoát không?",
  "pop.quitYes": "Thoát",
  "pop.quitNo": "Ở lại",
});

registerStrings("en", {
  "pop.quitTitle": "Quit the game?",
  "pop.quitText": "Your progress is saved automatically. Are you sure you want to quit?",
  "pop.quitYes": "Quit",
  "pop.quitNo": "Stay",
});

export interface ConfirmPopup {
  isOpen(): boolean;
  close(): void;
}

export interface ConfirmOptions {
  icon?: string | undefined;
  title: string;
  text: string;
  yes: string;
  no: string;
  onYes(): void;
  onClose?: (() => void) | undefined;
  html?: string | undefined;
  tone?: "danger" | "primary" | undefined;
  yesIcon?: string | undefined;
  cls?: string | undefined;
}

export function showConfirm(parent: HTMLElement, o: ConfirmOptions): ConfirmPopup {
  const el = document.createElement("div");
  el.className = `nst-set-confirm nst-pop on${o.cls ? ` ${o.cls}` : ""}`;
  el.innerHTML = `<div class="nst-set-cbox" role="alertdialog" aria-modal="true" aria-label="${escapeHtml(o.title)}">
      <span class="nst-set-cicon">${o.icon ?? CAMP_ICONS.close}</span>
      <div class="nst-set-ctitle">${escapeHtml(o.title)}</div>
      ${o.text ? `<p class="nst-set-ctext">${escapeHtml(o.text)}</p>` : ""}${o.html ?? ""}
      <div class="nst-set-cbtns">
        <button type="button" class="nst-camp-btn ghost" data-c="no"><span>${escapeHtml(o.no)}</span></button>
        <button type="button" class="nst-camp-btn ${o.tone ?? "danger"}" data-c="yes">${o.yesIcon ?? o.icon ?? CAMP_ICONS.close}<span>${escapeHtml(o.yes)}</span></button>
      </div>
    </div>`;
  let open = true;
  const close = (): void => {
    if (!open) return;
    open = false;
    el.inert = true;
    el.classList.add("closing");
    playUiFx("close", 0.6);
    const box = el.querySelector<HTMLElement>(".nst-set-cbox");
    if (box) moonOut(box, () => el.remove());
    else el.remove();
    o.onClose?.();
  };
  el.addEventListener("pointerdown", (e) => e.stopPropagation());
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    const c = (e.target as HTMLElement).closest<HTMLElement>("[data-c]")?.dataset.c;
    if (c === "yes") {
      close();
      o.onYes();
    } else if (c === "no" || e.target === el) close();
  });
  parent.appendChild(el);
  playUiFx("open", 0.55);
  const box = el.querySelector<HTMLElement>(".nst-set-cbox");
  if (box) moonIn(box);
  el.querySelector<HTMLElement>('[data-c="no"]')?.focus({ preventScroll: true });
  return { isOpen: () => open, close };
}

export function confirmQuit(parent: HTMLElement, onClose?: () => void): ConfirmPopup {
  return showConfirm(parent, {
    title: t("pop.quitTitle"),
    text: t("pop.quitText"),
    yes: t("pop.quitYes"),
    no: t("pop.quitNo"),
    onYes: () => window.close(),
    onClose,
  });
}
