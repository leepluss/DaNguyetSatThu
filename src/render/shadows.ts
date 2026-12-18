import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Markers } from "./markers";

export type ShadowMode = "high" | "disc" | "off";

export const DEFAULT_SHADOW: ShadowMode = "disc";
const STORAGE_KEY = "nst.shadow";
const MAP_SIZE = 2048;

export function parseShadowMode(v: string | null | undefined): ShadowMode | null {
  return v === "high" || v === "disc" || v === "off" ? v : null;
}

export function storedShadowMode(): ShadowMode | null {
  try {
    return parseShadowMode(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export class ShadowManager {
  private readonly sun: DirectionalLight;
  private readonly receivers: Mesh[];
  private readonly markers: Markers;
  private readonly casters = new Set<AbstractMesh>();
  private generator: ShadowGenerator | null = null;
  private mode: ShadowMode = "off";

  constructor(sun: DirectionalLight, receivers: Mesh[], markers: Markers, initial: ShadowMode, extent: number) {
    this.sun = sun;
    this.receivers = receivers;
    this.markers = markers;
    sun.position.copyFrom(sun.direction).normalize().scaleInPlace(-45);
    sun.autoUpdateExtends = false;
    sun.autoCalcShadowZBounds = false;
    this.setExtent(extent);
    this.markers.setShadowDiscs(false);
    this.setMode(initial, false);
  }

  setExtent(extent: number): void {
    const sun = this.sun;
    sun.orthoLeft = -extent;
    sun.orthoRight = extent;
    sun.orthoBottom = -extent;
    sun.orthoTop = extent;
    const depth = 45 + extent * 2;
    sun.shadowMinZ = -depth;
    sun.shadowMaxZ = depth;
    sun.forceProjectionMatrixCompute();
  }

  getMode(): ShadowMode {
    return this.mode;
  }

  setMode(mode: ShadowMode, remember = true): void {
    if (remember) {
      try {
        localStorage.setItem(STORAGE_KEY, mode);
      } catch {
      }
    }
    if (mode === this.mode) return;
    this.mode = mode;
    this.markers.setShadowDiscs(mode === "disc");
    if (mode === "high") this.enableMap();
    else this.disableMap();
  }

  addCaster(mesh: AbstractMesh): void {
    this.casters.add(mesh);
    this.generator?.addShadowCaster(mesh, false);
  }

  addReceiver(mesh: Mesh): void {
    if (!this.receivers.includes(mesh)) this.receivers.push(mesh);
    if (this.generator) this.setReceiver(mesh, true);
  }

  removeReceiver(mesh: Mesh): void {
    const i = this.receivers.indexOf(mesh);
    if (i >= 0) this.receivers.splice(i, 1);
  }

  dispose(): void {
    this.disableMap();
    this.casters.clear();
  }

  private enableMap(): void {
    if (this.generator) return;
    const g = new ShadowGenerator(MAP_SIZE, this.sun);
    g.usePercentageCloserFiltering = true;
    g.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    g.bias = 0.0004;
    g.normalBias = 0.02;
    g.darkness = 0.18;
    for (const m of this.casters) {
      if (m.isDisposed()) this.casters.delete(m);
      else g.addShadowCaster(m, false);
    }
    this.generator = g;
    this.setReceivers(true);
  }

  private disableMap(): void {
    if (!this.generator) return;
    this.setReceivers(false);
    this.generator.dispose();
    this.generator = null;
  }

  private setReceivers(on: boolean): void {
    for (const r of this.receivers) this.setReceiver(r, on);
  }

  private setReceiver(r: Mesh, on: boolean): void {
    r.receiveShadows = on;
    const mat = r.material;
    if (!mat) return;
    if (mat.isFrozen) mat.unfreeze();
    mat.markAsDirty(1 | 2 | 16);
  }
}
