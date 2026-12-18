import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { ColorCurves } from "@babylonjs/core/Materials/colorCurves";
import type { Scene } from "@babylonjs/core/scene";

export const BRIGHTNESS = {
  exposure: 1.3,
  contrast: 1,
  shadowsLift: 70,
  midtonesLift: 30,
  highlightsLift: 0,
  saturation: 8,
  hemi: 1.35,
  groundLift: 0.07,
  sun: 1.12,
  clear: 1.8,
};

export interface MoodLight {
  clear: Color4;
  fogDensity: number;
  hemiDiffuse: Color3;
  hemiGround: Color3;
  hemiIntensity: number;
  sunDiffuse: Color3;
  sunIntensity: number;
}

export interface Grade {
  exposure: number;
  shadows: number;
  midtones: number;
  clear: number;
}

let userLevel = 1;
const moodClear = new WeakMap<Scene, Color4>();

export function gradeFor(level: number): Grade {
  const b = BRIGHTNESS;
  const k = Number.isFinite(level) && level > 0 ? level : 1;
  return {
    exposure: b.exposure * k,
    shadows: Math.min(100, b.shadowsLift * k),
    midtones: Math.min(100, b.midtonesLift * k),
    clear: b.clear * k,
  };
}

export function applyImageGrade(scene: Scene): void {
  const b = BRIGHTNESS;
  const g = gradeFor(userLevel);
  const ip = scene.imageProcessingConfiguration;
  ip.exposure = g.exposure;
  ip.contrast = b.contrast;
  const curves = ip.colorCurves ?? new ColorCurves();
  curves.shadowsExposure = g.shadows;
  curves.midtonesExposure = g.midtones;
  curves.highlightsExposure = b.highlightsLift;
  curves.globalSaturation = b.saturation;
  ip.colorCurves = curves;
  ip.colorCurvesEnabled = true;
}

export function setUserBrightness(scene: Scene, level: number): void {
  if (!Number.isFinite(level) || level <= 0) return;
  userLevel = level;
  applyImageGrade(scene);
  const base = moodClear.get(scene);
  if (!base) return;
  liftedClear(base, scene.clearColor);
  scene.fogColor.set(scene.clearColor.r, scene.clearColor.g, scene.clearColor.b);
}

export function liftedClear(c: Color4, out: Color4): Color4 {
  const k = gradeFor(userLevel).clear;
  out.set(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k), c.a);
  return out;
}

export function applyMoodLight(scene: Scene, hemi: HemisphericLight, sun: DirectionalLight, m: MoodLight, fade = 1): void {
  const b = BRIGHTNESS;
  moodClear.set(scene, m.clear);
  liftedClear(m.clear, scene.clearColor);
  scene.fogColor.set(scene.clearColor.r, scene.clearColor.g, scene.clearColor.b);
  scene.fogDensity = m.fogDensity;
  hemi.diffuse.copyFrom(m.hemiDiffuse);
  hemi.groundColor.set(
    Math.min(1, m.hemiGround.r + b.groundLift),
    Math.min(1, m.hemiGround.g + b.groundLift),
    Math.min(1, m.hemiGround.b + b.groundLift * 1.2),
  );
  hemi.intensity = m.hemiIntensity * b.hemi * fade;
  sun.diffuse.copyFrom(m.sunDiffuse);
  sun.intensity = m.sunIntensity * b.sun * fade;
}
