import "@babylonjs/core/Animations/animatable";
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { Material } from "@babylonjs/core/Materials/material";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { NpcId } from "../../data/story";
import { mergeSkinnedMeshes } from "../enemies/mergeSkinned";
import { disposeReplaced, toonFromGltf } from "../materials/toon";
import { buildHullTemplate } from "../outline/inkHull";
import type { NpcSpot } from "./campProps";

export const NPC_BASE_URL = "assets/npc/";

interface NpcManifest {
  version: number;
  npcs: Record<string, { file: string; height: number }>;
}

interface NpcTemplate {
  container: AssetContainer;
  height: number;
}

const LOOK: Record<NpcId, { glow: number; idleSpeed: number; phase: number; firstFidget: number }> = {
  smith: { glow: 0.24, idleSpeed: 0.9, phase: 0.1, firstFidget: 5 },
  keeper: { glow: 0.26, idleSpeed: 0.95, phase: 0.55, firstFidget: 9 },
  merchant: { glow: 0.26, idleSpeed: 1.05, phase: 0.8, firstFidget: 13 },
};

export const FIDGET_GAP = { min: 8, max: 15 };

const GLOW_BASE = new WeakMap<Material, Color3>();

const templates = new WeakMap<Scene, Map<NpcId, Promise<NpcTemplate | null>>>();
let manifestPromise: Promise<NpcManifest | null> | null = null;

function loadManifest(base: string): Promise<NpcManifest | null> {
  manifestPromise ??= fetch(`${base}manifest.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? (r.json() as Promise<NpcManifest>) : null))
    .then((m) => (m && typeof m.npcs === "object" ? m : null))
    .catch(() => null);
  return manifestPromise;
}

export function loadNpcTemplate(scene: Scene, id: NpcId, base = NPC_BASE_URL): Promise<NpcTemplate | null> {
  let byId = templates.get(scene);
  if (!byId) templates.set(scene, (byId = new Map()));
  let p = byId.get(id);
  if (!p) {
    p = prepare(scene, id, base).catch((err: unknown) => {
      console.warn(`[render] Không nạp được nhân vật phụ "${id}".`, err);
      byId.delete(id);
      return null;
    });
    byId.set(id, p);
  }
  return p;
}

async function prepare(scene: Scene, id: NpcId, base: string): Promise<NpcTemplate | null> {
  const manifest = await loadManifest(base);
  const info = manifest?.npcs[id];
  if (!info) return null;
  const container = await LoadAssetContainerAsync(base + info.file, scene);
  mergeSkinnedMeshes(container, scene);
  const replaced = new Map<Material, StandardMaterial>();
  const look = LOOK[id];
  for (const m of container.meshes) {
    const old = m.material;
    if (!old) continue;
    const subs = (old as unknown as { subMaterials?: (Material | null)[] }).subMaterials;
    const swap = (src: Material): StandardMaterial => {
      let t = replaced.get(src);
      if (!t) {
        t = toonFromGltf(scene, src);
        t.emissiveColor = new Color3(look.glow, look.glow * 0.95, look.glow * 1.05);
        GLOW_BASE.set(t, t.emissiveColor.clone());
        replaced.set(src, t);
      }
      return t;
    };
    if (subs) subs.forEach((sm, i) => sm && (subs[i] = swap(sm)));
    else m.material = swap(old);
  }
  for (const [old, toon] of replaced) disposeReplaced(old, toon);
  return { container, height: info.height > 0 ? info.height : 2 };
}

const IDLE_BLEND = 0.04;

export class CampNpc {
  readonly id: NpcId;
  readonly root: TransformNode;
  readonly spot: NpcSpot;
  private readonly entries: { dispose(): void };
  private readonly hulls: Mesh[] = [];
  private readonly idle: AnimationGroup | null;
  private readonly fidget: AnimationGroup | null;
  private readonly gesture: AnimationGroup | null;
  private acting: AnimationGroup | null = null;
  private fidgetIn: number;
  readonly materials: StandardMaterial[] = [];

  constructor(scene: Scene, tpl: NpcTemplate, spot: NpcSpot, ink: ShaderMaterial, hullTemplates: Mesh[]) {
    this.id = spot.id;
    this.spot = spot;
    const look = LOOK[spot.id];
    const inst = tpl.container.instantiateModelsToScene((n) => `${n}_camp_${spot.id}`, false);
    this.entries = inst;
    this.root = new TransformNode(`campNpc_${spot.id}`, scene);
    this.root.position.set(spot.x, 0, spot.z);
    this.root.rotation.y = Math.atan2(spot.faceX - spot.x, spot.faceZ - spot.z);
    const k = spot.height / tpl.height;
    this.root.scaling.set(k * (spot.girth ?? 1), k, k * (spot.girth ?? 1));
    const meshes: Mesh[] = [];
    for (const r of inst.rootNodes) {
      r.parent = this.root;
      for (const n of [r, ...r.getDescendants(false)]) {
        const m = n as AbstractMesh;
        if (typeof m.getTotalVertices === "function" && m.getTotalVertices() > 0) {
          m.isPickable = false;
          if (m.skeleton) m.alwaysSelectAsActiveMesh = true;
          meshes.push(m as Mesh);
        }
      }
    }
    for (const m of meshes) {
      this.addHull(scene, m, ink, hullTemplates);
      const mat = m.material;
      const subs = (mat as unknown as { subMaterials?: (Material | null)[] } | null)?.subMaterials ?? [mat];
      for (const sm of subs) if (sm && GLOW_BASE.has(sm) && !this.materials.includes(sm as StandardMaterial)) this.materials.push(sm as StandardMaterial);
    }

    const byName = (name: string): AnimationGroup | null => inst.animationGroups.find((g) => g.name.startsWith(name)) ?? null;
    this.idle = byName("idle");
    this.fidget = byName("fidget");
    this.gesture = byName("gesture") ?? this.fidget;
    for (const g of inst.animationGroups) {
      g.stop();
      g.enableBlending = true;
      g.blendingSpeed = IDLE_BLEND;
    }
    if (this.idle) {
      const g = this.idle;
      g.speedRatio = look.idleSpeed;
      g.start(true, look.idleSpeed, g.from, g.to, false);
      g.goToFrame(g.from + (g.to - g.from) * look.phase);
    }
    this.fidgetIn = look.firstFidget;
    for (const g of new Set([this.fidget, this.gesture])) {
      g?.onAnimationGroupEndObservable.add(() => {
        if (this.acting !== g) return;
        this.acting = null;
        const idle = this.idle;
        if (idle && !idle.isPlaying) idle.start(true, look.idleSpeed, idle.from, idle.to, false);
      });
    }
  }

  private act(g: AnimationGroup | null): boolean {
    if (!g || this.acting) return false;
    this.acting = g;
    this.idle?.stop();
    g.start(false, 1, g.from, g.to, false);
    return true;
  }

  playGesture(): void {
    if (this.act(this.gesture)) this.fidgetIn = Math.max(this.fidgetIn, FIDGET_GAP.min);
  }

  update(dt: number): void {
    if (!this.fidget || this.acting) return;
    this.fidgetIn -= dt;
    if (this.fidgetIn > 0) return;
    this.act(this.fidget);
    this.fidgetIn = FIDGET_GAP.min + Math.random() * (FIDGET_GAP.max - FIDGET_GAP.min);
  }

  private addHull(scene: Scene, src: Mesh, ink: ShaderMaterial, hullTemplates: Mesh[]): void {
    const tpl = buildHullTemplate(src, scene);
    if (!tpl) return;
    hullTemplates.push(tpl);
    const hull = tpl.clone(`${src.name}_ink`, src.parent, true);
    hull.position.copyFrom(src.position);
    hull.rotationQuaternion = src.rotationQuaternion ? src.rotationQuaternion.clone() : null;
    hull.rotation.copyFrom(src.rotation);
    hull.scaling.copyFrom(src.scaling);
    hull.sideOrientation = src.sideOrientation;
    hull.skeleton = src.skeleton;
    hull.numBoneInfluencers = src.numBoneInfluencers;
    hull.updatePoseMatrix(src.getPoseMatrix());
    if (src.skeleton) hull.onBeforeRenderObservable.add(() => scene.resetCachedMaterial());
    hull.material = ink;
    hull.alwaysSelectAsActiveMesh = src.alwaysSelectAsActiveMesh;
    hull.isPickable = false;
    hull.setEnabled(true);
    this.hulls.push(hull);
  }

  setGlow(k: number): void {
    for (const m of this.materials) {
      const base = GLOW_BASE.get(m);
      if (!base) continue;
      if (m.isFrozen) m.unfreeze();
      m.emissiveColor.copyFrom(base).scaleInPlace(k);
    }
  }

  setInk(on: boolean): void {
    for (const h of this.hulls) h.setEnabled(on);
  }

  dispose(): void {
    for (const h of this.hulls) h.dispose();
    this.hulls.length = 0;
    this.entries.dispose();
    this.root.dispose();
  }
}
