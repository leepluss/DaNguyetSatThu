export type CameraMotionLevel = "full" | "reduced" | "off";

export interface CameraMotionScale {
  shake: number;
  kick: number;
  zoom: number;
  lead: number;
}

export const CAMERA_MOTION: Record<CameraMotionLevel, CameraMotionScale> = {
  full: { shake: 1, kick: 1, zoom: 1, lead: 1 },
  reduced: { shake: 0.35, kick: 0.35, zoom: 0.5, lead: 0.6 },
  off: { shake: 0, kick: 0, zoom: 0, lead: 0 },
};

export function resolveCameraMotion(setting: "auto" | CameraMotionLevel, osReducedMotion: boolean): CameraMotionLevel {
  if (setting === "auto") return osReducedMotion ? "off" : "full";
  return setting;
}
