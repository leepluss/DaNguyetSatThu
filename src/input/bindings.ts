import type { ButtonName } from "../sim/core/input";

export interface KeyBindings {
  moveUp: readonly string[];
  moveDown: readonly string[];
  moveLeft: readonly string[];
  moveRight: readonly string[];
  buttons: Readonly<Record<ButtonName, readonly string[]>>;
}

export const DEFAULT_BINDINGS: KeyBindings = {
  moveUp: ["KeyW", "ArrowUp"],
  moveDown: ["KeyS", "ArrowDown"],
  moveLeft: ["KeyA", "ArrowLeft"],
  moveRight: ["KeyD", "ArrowRight"],
  buttons: {
    Attack: ["Mouse0"],
    Dash: ["Space"],
    Skill1: ["KeyQ"],
    Skill2: ["KeyE"],
    Skill3: ["KeyR"],
    Ultimate: ["KeyF"],
  },
};

export type MoveAction = "moveUp" | "moveDown" | "moveLeft" | "moveRight";
export type BindAction = MoveAction | ButtonName;

export const BIND_ACTIONS: readonly BindAction[] = ["moveUp", "moveLeft", "moveDown", "moveRight", "Attack", "Dash", "Skill1", "Skill2", "Skill3", "Ultimate"];

const MOVES: readonly MoveAction[] = ["moveUp", "moveDown", "moveLeft", "moveRight"];

const RESERVED: ReadonlySet<string> = new Set([
  "Escape",
  "Tab",
  "KeyT",
  "Enter",
  "NumpadEnter",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
  "ContextMenu",
  "F5",
  "F11",
  "F12",
]);

const STORE_KEY = "nst.keys";

type Primary = Record<BindAction, string>;

function isMove(a: BindAction): a is MoveAction {
  return (MOVES as readonly string[]).includes(a);
}

function defaultPrimary(): Primary {
  const d = DEFAULT_BINDINGS;
  const out = {} as Primary;
  for (const a of BIND_ACTIONS) out[a] = (isMove(a) ? d[a] : d.buttons[a])[0] ?? "";
  return out;
}

const DEFAULT_ALT: Readonly<Partial<Record<BindAction, string>>> = {
  moveUp: "ArrowUp",
  moveDown: "ArrowDown",
  moveLeft: "ArrowLeft",
  moveRight: "ArrowRight",
};

export function isReservedKey(code: string): boolean {
  return RESERVED.has(code);
}

function valid(p: Primary): boolean {
  const seen = new Set<string>();
  for (const a of BIND_ACTIONS) {
    const c = p[a];
    if (typeof c !== "string" || c === "" || RESERVED.has(c) || seen.has(c)) return false;
    seen.add(c);
  }
  return true;
}

function load(): Primary {
  const base = defaultPrimary();
  try {
    if (typeof localStorage === "undefined") return base;
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<Record<string, unknown>>;
    const out = { ...base };
    for (const a of BIND_ACTIONS) {
      const v = data[a];
      if (typeof v === "string" && v.length > 0 && v.length < 32) out[a] = v;
    }
    return valid(out) ? out : base;
  } catch {
    return base;
  }
}

function save(p: Primary): void {
  try {
    if (typeof localStorage === "undefined") return;
    const def = defaultPrimary();
    const diff: Partial<Primary> = {};
    for (const a of BIND_ACTIONS) if (p[a] !== def[a]) diff[a] = p[a];
    if (Object.keys(diff).length === 0) localStorage.removeItem(STORE_KEY);
    else localStorage.setItem(STORE_KEY, JSON.stringify(diff));
  } catch {
    return;
  }
}

function build(p: Primary): KeyBindings {
  const used = new Set(Object.values(p));
  const list = (a: BindAction): readonly string[] => {
    const alt = DEFAULT_ALT[a];
    return alt && alt !== p[a] && !used.has(alt) ? [p[a], alt] : [p[a]];
  };
  return {
    moveUp: list("moveUp"),
    moveDown: list("moveDown"),
    moveLeft: list("moveLeft"),
    moveRight: list("moveRight"),
    buttons: {
      Attack: list("Attack"),
      Dash: list("Dash"),
      Skill1: list("Skill1"),
      Skill2: list("Skill2"),
      Skill3: list("Skill3"),
      Ultimate: list("Ultimate"),
    },
  };
}

let primary: Primary = load();
let current: KeyBindings = build(primary);
const listeners = new Set<() => void>();

function commit(next: Primary): void {
  primary = next;
  current = build(next);
  save(next);
  for (const fn of Array.from(listeners)) fn();
}

export function getBindings(): KeyBindings {
  return current;
}

export function bindingOf(action: BindAction): string {
  return primary[action];
}

export function isDefaultBindings(): boolean {
  const def = defaultPrimary();
  return BIND_ACTIONS.every((a) => primary[a] === def[a]);
}

export function setBinding(action: BindAction, code: string): BindAction | null | false {
  if (!code || RESERVED.has(code)) return false;
  const old = primary[action];
  if (old === code) return null;
  const next = { ...primary };
  const other = BIND_ACTIONS.find((a) => a !== action && next[a] === code) ?? null;
  if (other) next[other] = old;
  next[action] = code;
  commit(next);
  return other;
}

export function resetBindings(): void {
  commit(defaultPrimary());
}

export function onBindingsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
