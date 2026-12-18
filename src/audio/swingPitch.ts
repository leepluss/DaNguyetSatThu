export const SWING_PITCH = {
  stepSemitones: 1.25,
  finisherRate: 0.92,
  comboJitter: 0.02,
} as const;

const COMBO_STEPS = new Map<string, readonly number[]>([
  ["atk1", [0]],
  ["atk2", [1]],
  ["atk3", [2, 2]],
  ["atk4", [4]],
]);

export interface SwingPitch {
  rate: number;
  jitter?: number;
}

export function swingSample(weight: number): "swing_heavy" | "swing_light" {
  return weight >= 1 ? "swing_heavy" : "swing_light";
}

export function comboStep(moveId: string, hitIndex: number): number | null {
  const steps = COMBO_STEPS.get(moveId);
  if (!steps || steps.length === 0) return null;
  return steps[Math.max(0, Math.min(hitIndex, steps.length - 1))] ?? null;
}

export function playerSwingPitch(moveId: string, hitIndex: number, weight: number, inCombo: boolean): SwingPitch {
  const base = weight === 2 ? SWING_PITCH.finisherRate : 1;
  const step = inCombo ? comboStep(moveId, hitIndex) : null;
  if (step === null) return { rate: base };
  return { rate: base * 2 ** ((step * SWING_PITCH.stepSemitones) / 12), jitter: SWING_PITCH.comboJitter };
}
