export const HAPTIC = {
  tap: 0,
  dealHeavy: 1,
  hurt: 2,
  killElite: 2,
  big: 3,
  killBoss: 4,
} as const;

const GAP_MS = 70;

let enabled = true;
let busyUntil = -Infinity;
let busyLevel = -1;

function vibrateApi(): ((pattern: number | number[]) => boolean) | null {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return null;
  return navigator.vibrate.bind(navigator);
}

export function setHapticsEnabled(on: boolean): void {
  if (enabled === on) return;
  enabled = on;
  if (!on) {
    busyUntil = -Infinity;
    busyLevel = -1;
    try {
      vibrateApi()?.(0);
    } catch {
    }
  }
}

export function hapticsEnabled(): boolean {
  return enabled;
}

export function haptic(pattern: number | readonly number[], level: number, now = performance.now()): boolean {
  if (!enabled) return false;
  if (now < busyUntil && level <= busyLevel) return false;
  const vibrate = vibrateApi();
  if (!vibrate) return false;
  const total = typeof pattern === "number" ? pattern : pattern.reduce((a, b) => a + b, 0);
  busyUntil = now + total + GAP_MS;
  busyLevel = level;
  try {
    return vibrate(typeof pattern === "number" ? pattern : [...pattern]);
  } catch {
    return false;
  }
}

export function resetHaptics(): void {
  enabled = true;
  busyUntil = -Infinity;
  busyLevel = -1;
}
