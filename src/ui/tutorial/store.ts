const STORE_KEY = "nst.tutorial.v1";
const DONE_KEY = "nst.tutorial.done";

const listeners = new Set<() => void>();

export function loadTutorialSeen(all: readonly string[]): Set<string> {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return new Set();
    const list: unknown = JSON.parse(raw);
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set(all);
  }
}

export function saveTutorialSeen(seen: ReadonlySet<string>): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...seen]));
  } catch {
  }
}

export function resetTutorial(): void {
  try {
    localStorage.removeItem(STORE_KEY);
  } catch {
  }
  for (const fn of Array.from(listeners)) fn();
}

export function onTutorialReset(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function tutorialDone(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markTutorialDone(): void {
  try {
    localStorage.setItem(DONE_KEY, "1");
  } catch {
  }
}