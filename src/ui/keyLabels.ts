import { getBindings } from "../input/bindings";
import type { KeyBindings } from "../input/bindings";
import type { ButtonName } from "../sim/core/input";
import { t } from "./i18n";

const SYMBOLS: Readonly<Record<string, string>> = {
  Comma: ",",
  Period: ".",
  Slash: "/",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Minus: "-",
  Equal: "=",
  CapsLock: "Caps",
  Backspace: "Bksp",
  Delete: "Del",
  Insert: "Ins",
  PageUp: "PgUp",
  PageDown: "PgDn",
};

export function keyLabel(code: string): string {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return `Num${code.slice(6).replace("Add", "+").replace("Subtract", "-").replace("Multiply", "*").replace("Divide", "/").replace("Decimal", ".")}`;
  const sym = SYMBOLS[code];
  if (sym) return sym;
  switch (code) {
    case "Space":
      return "Space";
    case "Mouse0":
      return t("key.mouse0");
    case "Mouse1":
      return t("key.mouse1");
    case "Mouse2":
      return t("key.mouse2");
    case "ShiftLeft":
    case "ShiftRight":
      return "Shift";
    case "ArrowUp":
      return t("key.up");
    case "ArrowDown":
      return t("key.down");
    case "ArrowLeft":
      return t("key.left");
    case "ArrowRight":
      return t("key.right");
    case "Backquote":
      return "`";
    default:
      return code;
  }
}

export function kbdHtml(label: string): string {
  return `<kbd>${label}</kbd>`;
}

export function resultKeyParams(): Record<string, string> {
  return { enter: kbdHtml("Enter"), r: kbdHtml("R") };
}

export function primaryKey(button: ButtonName, bindings: KeyBindings = getBindings()): string {
  const code = bindings.buttons[button][0];
  return code === undefined ? "" : keyLabel(code);
}

export function createKeyHints(parent: HTMLElement, bindings: KeyBindings = getBindings()): HTMLElement {
  const el = document.createElement("div");
  el.className = "nst-keys";
  renderKeyHints(el, bindings);
  parent.appendChild(el);
  return el;
}

export function renderKeyHints(el: HTMLElement, bindings: KeyBindings = getBindings()): void {
  const first = (list: readonly string[]): string => keyLabel(list[0] ?? "");
  const move = [bindings.moveUp, bindings.moveLeft, bindings.moveDown, bindings.moveRight].map(first);
  const kbd = (s: string): string => `<kbd>${s}</kbd>`;
  const rows: Array<[string, string]> = [
    [move.map(kbd).join(""), t("keys.move")],
    [kbd(primaryKey("Attack", bindings)), t("keys.attack")],
    [kbd(primaryKey("Dash", bindings)), t("keys.dash")],
    [
      [kbd(primaryKey("Skill1", bindings)), kbd(primaryKey("Skill2", bindings)), kbd(primaryKey("Skill3", bindings))].join(""),
      [t("skill.skill1"), t("skill.skill2"), t("skill.skill3")].join(", "),
    ],
    [kbd(primaryKey("Ultimate", bindings)), t("skill.ultFull")],
    [kbd("Tab"), t("keys.list")],
    [kbd("T"), t("keys.auto")],
    [kbd("Esc"), t("keys.pause")],
  ];
  el.innerHTML = rows.map(([k, text]) => `<div>${k} ${text}</div>`).join("");
}
