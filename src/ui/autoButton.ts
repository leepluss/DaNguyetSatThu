import "./autoButton.css";
import type { PresentationContext } from "../game/context";
import { onLangChange, registerStrings, t } from "./i18n";

registerStrings("vi", {
  "hud.autoLabel": "Tự đánh",
  "hud.autoOn": "Tự đánh: bật. Chạm cần hoặc nút để tự điều khiển.",
  "hud.autoOff": "Tự đánh: tắt",
  "hud.autoLocked": "Qua ải này một lần để mở Tự đánh.",
  "hud.autoLockedTip": "Tự đánh (chưa mở: cần qua ải này trước)",
});
registerStrings("en", {
  "hud.autoLabel": "Auto battle",
  "hud.autoOn": "Auto battle on. Touch the stick or a button to take over.",
  "hud.autoOff": "Auto battle off",
  "hud.autoLocked": "Clear this stage once to unlock auto battle.",
  "hud.autoLockedTip": "Auto battle (locked: clear this stage first)",
});

const AUTO_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1"/><path d="M17.6 3.4v3.7h-3.7"/><path d="M10.2 9v6l4.8-3z" fill="currentColor" stroke-width="1.4"/></svg>`;

const LOCK_ICON = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 10V7.5a4 4 0 0 1 8 0V10h.5A1.5 1.5 0 0 1 18 11.5v7a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 18.5v-7A1.5 1.5 0 0 1 7.5 10zm2 0h4V7.5a2 2 0 0 0-4 0z"/></svg>`;

export interface AutoButton {
  dispose(): void;
}

export function createAutoButton(ctx: PresentationContext, hudSafe: HTMLElement): AutoButton {
  const auto = ctx.auto;
  if (!auto) return { dispose: () => undefined };
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nst-run-auto";
  btn.innerHTML = `<span class="nst-run-auto-face" aria-hidden="true">${AUTO_ICON}<span class="nst-run-auto-ring"></span><span class="nst-run-auto-lock">${LOCK_ICON}</span></span><span class="nst-run-auto-cap" aria-hidden="true"></span><kbd class="nst-hkey" aria-hidden="true">T</kbd>`;
  btn.setAttribute("aria-keyshortcuts", "T");
  const cap = btn.querySelector<HTMLElement>(".nst-run-auto-cap")!;
  hudSafe.appendChild(btn);
  const note = document.createElement("div");
  note.className = "nst-run-auto-note";
  note.setAttribute("role", "status");
  hudSafe.appendChild(note);
  let noteTimer = 0;

  const roomEl = hudSafe.querySelector<HTMLElement>(".nst-room");
  let ro: ResizeObserver | null = null;
  const place = (): void => {
    const w = roomEl ? roomEl.offsetWidth : 0;
    btn.style.setProperty("--room-w", `${w}px`);
    btn.classList.toggle("off-room", roomEl !== null && w === 0);
  };
  if (roomEl && typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(place);
    ro.observe(roomEl);
  }
  place();

  const render = (): void => {
    const locked = !auto.available;
    btn.classList.toggle("on", auto.on);
    btn.classList.toggle("locked", locked);
    btn.setAttribute("aria-pressed", String(auto.on));
    btn.setAttribute("aria-disabled", String(locked));
    btn.setAttribute("aria-label", t(locked ? "hud.autoLockedTip" : "hud.autoLabel"));
    cap.textContent = t("hud.autoLabel");
    btn.title = locked ? t("hud.autoLockedTip") : `${t("hud.autoLabel")} (T)`;
  };
  const flash = (key: string, ms: number): void => {
    note.textContent = t(key);
    note.classList.add("show");
    window.clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => note.classList.remove("show"), ms);
  };
  const toggle = (): void => {
    if (!auto.available) {
      flash("hud.autoLocked", 2200);
      return;
    }
    auto.set(!auto.on);
    if (auto.on) flash("hud.autoOn", 2600);
    else flash("hud.autoOff", 1200);
  };

  btn.addEventListener("pointerdown", (e) => e.stopPropagation());
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    btn.blur();
    toggle();
  });
  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== "KeyT" || e.repeat || ctx.app.mode !== "run") return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    e.preventDefault();
    toggle();
  };
  window.addEventListener("keydown", onKey);

  render();
  const offs = [auto.onChange(render), onLangChange(render)];
  return {
    dispose(): void {
      for (const off of offs) off();
      ro?.disconnect();
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(noteTimer);
      btn.remove();
      note.remove();
    },
  };
}
