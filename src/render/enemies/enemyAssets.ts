import "@babylonjs/core/Animations/animatable";
import type { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import type { AssetContainer } from "@babylonjs/core/assetContainer";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { Material } from "@babylonjs/core/Materials/material";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Node } from "@babylonjs/core/node";
import type { Scene } from "@babylonjs/core/scene";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { disposeReplaced, toonFromGltf } from "../materials/toon";
import { attackClipKey, strikeSeconds, type AttackClipPhase, type EnemyClipKey } from "./enemyClips";
import { MaterialVariants } from "./materialVariants";
import { mergeSkinnedMeshes } from "./mergeSkinned";
import { pruneConstantChannels } from "./pruneAnims";

export const ENEMY_BASE_URL = "assets/enemies/";

export type { AttackClipPhase, EnemyClipKey } from "./enemyClips";

export type AttackClips = Partial<Record<AttackClipPhase, string>> & {
  strikeAt?: number;
};

export interface ArchetypeManifest {
  file: string;
  scale?: number;
  yawOffsetDeg?: number;
  height?: number;
  clips?: Partial<Record<EnemyClipKey, string>>;
  strikeAt?: number;
  strikeAtUnit?: "fraction";
  attackClips?: Record<string, AttackClips>;
  tone?: EnemyTone;
  yOffset?: number;
}

export interface EnemyTone {
  mul?: number[];
  emissive?: number[];
}

export function wantedClips(info: ArchetypeManifest): [string, string][] {
  const out: [string, string][] = [];
  for (const [k, name] of Object.entries(info.clips ?? {})) if (typeof name === "string" && name) out.push([k, name]);
  const atk = info.attackClips;
  if (atk && typeof atk === "object") {
    for (const [id, ac] of Object.entries(atk)) {
      if (!ac || typeof ac !== "object") continue;
      for (const phase of ["windup", "strike", "recover"] as const) {
        const name = ac[phase];
        if (typeof name === "string" && name) out.push([attackClipKey(id, phase), name]);
      }
    }
  }
  return out;
}

export interface EnemyManifest {
  version: number;
  archetypes: Record<string, ArchetypeManifest>;
}

export interface EnemyInstance {
  root: TransformNode;
  meshes: Mesh[];
  clips: Map<string, AnimationGroup>;
  dispose(): void;
}

export class EnemyTemplate {
  readonly archetype: string;
  readonly info: ArchetypeManifest;
  readonly height: number;
  private readonly container: AssetContainer;
  private readonly clipNames: Map<string, string>;
  private count = 0;

  constructor(archetype: string, info: ArchetypeManifest, container: AssetContainer, clipNames: Map<string, string>) {
    this.archetype = archetype;
    this.info = info;
    this.container = container;
    this.clipNames = clipNames;
    this.height = info.height ?? 1.4;
  }

  strikeAtFor(attackId: string): number | undefined {
    const ac = this.info.attackClips?.[attackId];
    const own = ac?.strikeAt;
    if (typeof own === "number" && own >= 0) {
      return strikeSeconds(own, this.info.strikeAtUnit, this.clipSeconds(ac?.strike ?? ac?.windup));
    }
    const v = this.info.strikeAt;
    if (typeof v !== "number") return undefined;
    return strikeSeconds(v, this.info.strikeAtUnit, this.clipSeconds(this.info.clips?.strike));
  }

  private clipSeconds(name: string | undefined): number | undefined {
    if (!name) return undefined;
    const g = this.container.animationGroups.find((x) => x.name === name);
    if (!g) return undefined;
    const fps = g.targetedAnimations[0]?.animation.framePerSecond ?? 60;
    return (g.to - g.from) / fps;
  }

  instantiate(): EnemyInstance {
    const id = this.count++;
    const inst = this.container.instantiateModelsToScene((n) => `${n}_${this.archetype}${id}`, false);
    const root = new TransformNode(`enemyModel_${this.archetype}${id}`, this.container.scene);
    const s = this.info.scale ?? 1;
    root.scaling.setAll(s);
    root.rotation.y = ((this.info.yawOffsetDeg ?? 0) * Math.PI) / 180;
    if (typeof this.info.yOffset === "number") root.position.y = this.info.yOffset;
    const meshes: Mesh[] = [];
    const visit = (n: Node): void => {
      const mesh = n as AbstractMesh;
      if (typeof mesh.getTotalVertices === "function" && mesh.getTotalVertices() > 0) {
        mesh.isPickable = false;
        if (mesh.skeleton) mesh.alwaysSelectAsActiveMesh = true;
        meshes.push(mesh as Mesh);
      }
    };
    for (const r of inst.rootNodes) {
      r.parent = root;
      visit(r);
      for (const d of r.getDescendants(false)) visit(d);
    }
    const clips = new Map<string, AnimationGroup>();
    const source = this.container.animationGroups;
    for (const [key, name] of this.clipNames) {
      const i = source.findIndex((g) => g.name === name);
      const g = i >= 0 ? inst.animationGroups[i] : undefined;
      if (g) clips.set(key, g);
    }
    for (const g of inst.animationGroups) g.stop();
    return {
      root,
      meshes,
      clips,
      dispose: () => {
        inst.dispose();
        root.dispose(false, false);
      },
    };
  }
}

export interface ModelLook {
  scale: number;
  tint: Color3 | null;
  height: number;
}

export interface ResolvedModel {
  template: EnemyTemplate;
  look: ModelLook;
}

const STAND_INS: Record<string, { base: string; height: number; tint: Color3 }> = {
  boss: { base: "elite", height: 4, tint: new Color3(0.5, 0.56, 0.36) },
};

export class EnemyAssets {
  private readonly scene: Scene;
  private readonly templates = new Map<string, EnemyTemplate>();
  readonly ready: Promise<void>;
  readonly variants: MaterialVariants;

  private manifest: EnemyManifest | null = null;
  private readonly baseUrl: string;
  private readonly pending = new Map<string, Promise<void>>();

  constructor(scene: Scene, baseUrl = ENEMY_BASE_URL, lazy = false) {
    this.scene = scene;
    this.baseUrl = baseUrl;
    this.variants = new MaterialVariants(scene);
    this.manifestReady = this.load(baseUrl);
    this.ready = this.manifestReady.then(() => (lazy ? undefined : this.ensure(Object.keys(this.manifest?.archetypes ?? {}))));
  }

  async ensure(archetypes: Iterable<string>): Promise<void> {
    await this.manifestReady;
    const jobs: Promise<void>[] = [];
    for (const arch of archetypes) {
      const info = this.manifest?.archetypes[arch];
      if (!info || this.templates.has(arch)) continue;
      let job = this.pending.get(arch);
      if (!job) {
        job = this.prepare(arch, info, this.baseUrl)
          .then((t) => {
            if (t) this.templates.set(arch, t);
          })
          .catch((err: unknown) => console.warn(`[render] Không nạp được model quái "${arch}", dùng hình tạm.`, err));
        this.pending.set(arch, job);
      }
      jobs.push(job);
    }
    await Promise.all(jobs);
  }

  missing(archetype: string): boolean {
    return !!this.manifest?.archetypes[archetype] && !this.templates.has(archetype);
  }

  private manifestReady: Promise<void> = Promise.resolve();

  get(archetype: string): EnemyTemplate | undefined {
    return this.templates.get(archetype);
  }

  resolve(archetype: string): ResolvedModel | undefined {
    const own = this.templates.get(archetype);
    if (own) return { template: own, look: { scale: 1, tint: null, height: own.height } };
    const stand = STAND_INS[archetype];
    const base = stand ? this.templates.get(stand.base) : undefined;
    if (!stand || !base) return undefined;
    return { template: base, look: { scale: stand.height / base.height, tint: stand.tint, height: stand.height } };
  }

  private async load(baseUrl: string): Promise<void> {
    let manifest: EnemyManifest;
    try {
      const res = await fetch(`${baseUrl}manifest.json`, { cache: "no-cache" });
      if (!res.ok) return;
      manifest = (await res.json()) as EnemyManifest;
    } catch {
      return;
    }
    if (!manifest || typeof manifest.archetypes !== "object") return;
    this.manifest = manifest;
  }

  private async prepare(arch: string, info: ArchetypeManifest, baseUrl: string): Promise<EnemyTemplate | null> {
    if (!info || typeof info.file !== "string") return null;
    const container = await LoadAssetContainerAsync(baseUrl + info.file, this.scene);
    const pairs = wantedClips(info);
    const wanted = new Set(pairs.map(([, n]) => n));
    for (const g of container.animationGroups.slice()) {
      if (!wanted.has(g.name)) {
        g.dispose();
        container.animationGroups.splice(container.animationGroups.indexOf(g), 1);
      }
    }
    const clipNames = new Map<string, string>();
    for (const [k, name] of pairs) {
      if (container.animationGroups.some((g) => g.name === name)) clipNames.set(k, name);
      else console.warn(`[render] Model quái "${arch}" không có clip "${name}" (khóa ${k}).`);
    }
    pruneConstantChannels(container.animationGroups);
    mergeSkinnedMeshes(container, this.scene);
    const replaced = new Map<Material, Material>();
    for (const m of container.meshes) {
      const old = m.material;
      if (!old) continue;
      const subs = (old as unknown as { subMaterials?: (Material | null)[] }).subMaterials;
      if (subs) {
        subs.forEach((sm, i) => {
          if (!sm) return;
          let t = replaced.get(sm);
          if (!t) replaced.set(sm, (t = dungeonTone(toonFromGltf(this.scene, sm), arch, info.tone)));
          subs[i] = t;
        });
        continue;
      }
      let toon = replaced.get(old);
      if (!toon) replaced.set(old, (toon = dungeonTone(toonFromGltf(this.scene, old), arch, info.tone)));
      m.material = toon;
    }
    for (const [old, toon] of replaced) {
      disposeReplaced(old, toon);
      toon.freeze();
    }
    return new EnemyTemplate(arch, info, container, clipNames);
  }
}

export const ENEMY_EYE_GLOW = new Color3(0.45, 1, 0.85);

function color3(v: number[] | undefined, fallback: Color3): Color3 {
  if (!Array.isArray(v) || v.length < 3 || !v.every((x) => typeof x === "number" && Number.isFinite(x))) return fallback;
  return new Color3(v[0]!, v[1]!, v[2]!);
}

function dungeonTone(m: StandardMaterial, archetype: string, tone?: EnemyTone): StandardMaterial {
  if (archetype === "boss") {
    m.diffuseColor = m.diffuseColor.multiply(new Color3(1.75, 1.85, 1.55));
    m.emissiveTexture = m.diffuseTexture;
    m.emissiveColor = new Color3(0.3, 0.33, 0.27);
    return m;
  }
  if (tone && typeof tone === "object") {
    m.diffuseColor = m.diffuseColor.multiply(color3(tone.mul, new Color3(0.66, 0.64, 0.7)));
    m.emissiveColor = m.emissiveColor.add(color3(tone.emissive, Color3.Black()));
    return m;
  }
  if (/glow|eye/i.test(m.name)) {
    m.disableLighting = true;
    m.emissiveColor = ENEMY_EYE_GLOW;
    m.diffuseTexture = null;
    return m;
  }
  m.diffuseColor = m.diffuseColor.multiply(new Color3(0.66, 0.64, 0.7));
  return m;
}
