import { BIND_ACTIONS, bindingOf, isDefaultBindings, isReservedKey, onBindingsChange, resetBindings, setBinding } from "../../input/bindings";
import type { BindAction } from "../../input/bindings";
import { playUiFx } from "../../audio/index";
import { registerStrings, t } from "../i18n";
import { keyLabel } from "../keyLabels";
import { escapeHtml } from "../runText";

registerStrings("vi", {
  "kb.title": "Phím chiến đấu",
  "kb.hint": "Bấm vào một phím rồi nhấn phím mới. Chuột phải và chuột giữa cũng gán được.",
  "kb.wait": "Nhấn phím…",
  "kb.reset": "Mặc định",
  "kb.move": "Di chuyển",
  "kb.attack": "Đánh",
  "kb.dash": "Lướt",
  "kb.fixed": "Cố định",
  "kb.list": "Ân thưởng đã nhặt",
  "kb.auto": "Tự đánh",
  "kb.pause": "Tạm dừng",
  "kb.reserved": "Phím {k} dành riêng cho game, chọn phím khác.",
  "kb.swapped": "{k} đã chuyển sang {a}.",
  "kb.cancel": "Esc để hủy",
});

registerStrings("en", {
  "kb.title": "Combat keys",
  "kb.hint": "Click a key, then press the new one. Right and middle mouse buttons work too.",
  "kb.wait": "Press a key…",
  "kb.reset": "Defaults",
  "kb.move": "Move",
  "kb.attack": "Attack",
  "kb.dash": "Dash",
  "kb.fixed": "Fixed",
  "kb.list": "Rewards picked",
  "kb.auto": "Auto battle",
  "kb.pause": "Pause",
  "kb.reserved": "{k} is reserved by the game, pick another key.",
  "kb.swapped": "{k} moved to {a}.",
  "kb.cancel": "Esc to cancel",
});

const MOVE_ORDER: readonly BindAction[] = ["moveUp", "moveLeft", "moveDown", "moveRight"];
const MOVE_DIR: Readonly<Record<string, string>> = { moveUp: "key.up", moveLeft: "key.left", moveDown: "key.down", moveRight: "key.right" };

function actionName(a: BindAction): string {
  switch (a) {
    case "moveUp":
    case "moveDown":
    case "moveLeft":
    case "moveRight":
      return `${t("kb.move")} (${t(MOVE_DIR[a] ?? "")})`;
    case "Attack":
      return t("kb.attack");
    case "Dash":
      return t("kb.dash");
    case "Skill1":
      return t("skill.skill1");
    case "Skill2":
      return t("skill.skill2");
    case "Skill3":
      return t("skill.skill3");
    case "Ultimate":
      return t("skill.ultFull");
  }
}

export interface KeyRebind {
  readonly el: HTMLElement;
  refresh(): void;
  isCapturing(): boolean;
  cancel(): void;
  dispose(): void;
}

export function createKeyRebind(): KeyRebind {
  const el = document.createElement("div");
  el.className = "nst-kb";
  let waiting: BindAction | null = null;
  let note = "";
  let noteBad = false;
  let noteTimer = 0;
  let skipClick = false;

  const keyBtn = (a: BindAction): string => {
    const on = waiting === a;
    const label = on ? t("kb.wait") : keyLabel(bindingOf(a));
    return `<button type="button" class="nst-kb-key${on ? " wait" : ""}" data-bind="${a}" title="${escapeHtml(actionName(a))}" aria-label="${escapeHtml(`${actionName(a)}: ${label}`)}"><kbd>${escapeHtml(label)}</kbd></button>`;
  };
  const row = (name: string, keys: string, cls = ""): string =>
    `<div class="nst-kb-row${cls}"><span class="nst-kb-name">${escapeHtml(name)}</span><span class="nst-kb-keys">${keys}</span></div>`;
  const fixed = (k: string): string => `<span class="nst-kb-fixed"><kbd>${escapeHtml(k)}</kbd></span>`;

  function render(): void {
    const actions = BIND_ACTIONS.filter((a) => !MOVE_ORDER.includes(a));
    el.innerHTML = `<div class="nst-kb-grid">
        ${row(t("kb.move"), MOVE_ORDER.map(keyBtn).join(""), " move")}
        ${actions.map((a) => row(actionName(a), keyBtn(a))).join("")}
        ${row(t("kb.list"), fixed("Tab"), " dim")}
        ${row(t("kb.auto"), fixed("T"), " dim")}
        ${row(t("kb.pause"), fixed("Esc"), " dim")}
      </div>
      <div class="nst-kb-foot">
        <span class="nst-kb-note${noteBad ? " bad" : ""}${note ? " on" : ""}">${escapeHtml(note || (waiting ? t("kb.cancel") : t("kb.hint")))}</span>
        <button type="button" class="nst-camp-btn ghost small nst-kb-reset" data-kb="reset"${isDefaultBindings() ? " disabled" : ""}><span>${escapeHtml(t("kb.reset"))}</span></button>
      </div>`;
  }

  function flash(text: string, bad: boolean): void {
    note = text;
    noteBad = bad;
    window.clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => {
      note = "";
      render();
    }, 2600);
  }

  function stop(): void {
    if (waiting === null) return;
    waiting = null;
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerdown", onPointer, true);
    render();
  }

  function assign(code: string): void {
    const a = waiting;
    if (a === null) return;
    if (isReservedKey(code)) {
      flash(t("kb.reserved", { k: keyLabel(code) }), true);
      playUiFx("error", 0.8);
      render();
      return;
    }
    waiting = null;
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerdown", onPointer, true);
    const prev = bindingOf(a);
    const other = setBinding(a, code);
    if (other) flash(t("kb.swapped", { k: keyLabel(prev), a: actionName(other) }), false);
    playUiFx("equip", 0.55);
    render();
  }

  const onKey = (e: KeyboardEvent): void => {
    if (waiting === null) return;
    if (e.code === "Escape") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat || !e.code) return;
    assign(e.code);
  };

  const onPointer = (e: PointerEvent): void => {
    if (waiting === null || e.pointerType === "touch") return;
    const onSelf = (e.target as HTMLElement | null)?.closest<HTMLElement>(".nst-kb-key.wait") !== null;
    if (e.button === 0 && !onSelf) {
      stop();
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    const code = e.button === 0 ? "Mouse0" : e.button === 1 ? "Mouse1" : e.button === 2 ? "Mouse2" : "";
    if (!code) return;
    skipClick = onSelf;
    assign(code);
  };

  el.addEventListener("contextmenu", (e) => {
    if (waiting !== null) e.preventDefault();
  });

  el.addEventListener("click", (e) => {
    if (skipClick) {
      skipClick = false;
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest("[data-kb='reset']")) {
      stop();
      resetBindings();
      note = "";
      render();
      return;
    }
    const btn = target.closest<HTMLElement>("[data-bind]");
    if (!btn || waiting !== null) return;
    const a = btn.dataset.bind as BindAction | undefined;
    if (!a || !BIND_ACTIONS.includes(a)) return;
    waiting = a;
    note = "";
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    render();
    el.querySelector<HTMLElement>(".nst-kb-key.wait")?.focus({ preventScroll: true });
  });

  const off = onBindingsChange(render);
  render();

  return {
    el,
    refresh: render,
    isCapturing: () => waiting !== null,
    cancel: stop,
    dispose(): void {
      stop();
      off();
      window.clearTimeout(noteTimer);
      el.remove();
    },
  };
}
