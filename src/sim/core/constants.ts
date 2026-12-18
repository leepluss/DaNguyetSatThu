export const SIM_HZ = 60;

export const SIM_DT = 1 / SIM_HZ;

export const MAX_STEPS_PER_FRAME = 5;

export const MAX_FRAME_SECONDS = 0.25;

export function secondsToTicks(seconds: number): number {
  return Math.max(0, Math.ceil(seconds * SIM_HZ - 1e-9));
}
