import { AUTO_LADDER, type DeviceHints } from "../render/autoQuality";
import { coarsePointerOnly } from "../render/quality";

const LEVEL_KEY = "nst-auto-gfx";

export function deviceHints(gpu: string): DeviceHints {
  const nav = (typeof navigator === "undefined" ? {} : navigator) as Partial<Navigator> & { deviceMemory?: number };
  return {
    mobile: coarsePointerOnly(),
    cores: typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 0,
    memoryGb: typeof nav.deviceMemory === "number" ? nav.deviceMemory : 0,
    gpu,
  };
}

function storage(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadAutoLevel(): number | null {
  try {
    const raw = storage()?.getItem(LEVEL_KEY);
    if (raw == null) return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n < AUTO_LADDER.length ? n : null;
  } catch {
    return null;
  }
}

export function saveAutoLevel(index: number): void {
  try {
    storage()?.setItem(LEVEL_KEY, String(index));
  } catch {
  }
}
