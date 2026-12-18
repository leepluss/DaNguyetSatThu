import type { Camera } from "@babylonjs/core/Cameras/camera";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { buildHullTemplate, createInkHullMaterial } from "./inkHull";
import { InkPost } from "./inkPost";

export type OutlineMode = "off" | "hull" | "post";

export const OUTLINE_MODES: readonly OutlineMode[] = ["off", "hull", "post"];

export function parseOutlineMode(v: string | null | undefined): OutlineMode | null {
  return v === "off" || v === "hull" || v === "post" ? v : null;
}

export type InkStyle = "ink" | "armor" | "rage";

const HULL_WIDTH = 0.028;

export class OutlineManager {
  private readonly scene: Scene;
  private mode: OutlineMode = "off";
  private readonly hulls = new Set<AbstractMesh>();
  private readonly templates = new Map<number, Mesh>();
  private readonly mats: Record<InkStyle, ShaderMaterial>;
  private readonly post: InkPost;

  constructor(scene: Scene, camera: Camera, mode: OutlineMode) {
    this.scene = scene;
    this.mats = {
      ink: createInkHullMaterial(scene, "inkHull", new Color4(0.02, 0.015, 0.02, 1), HULL_WIDTH),
      armor: createInkHullMaterial(scene, "inkHullArmor", new Color4(0.62, 0.86, 0.9, 1), HULL_WIDTH * 1.9),
      rage: createInkHullMaterial(scene, "inkHullRage", new Color4(0.9, 0.06, 0.05, 1), HULL_WIDTH * 2.2),
    };
    this.post = new InkPost(scene, camera);
    this.setMode(mode);
  }

  getMode(): OutlineMode {
    return this.mode;
  }

  setMode(mode: OutlineMode): void {
    this.mode = mode;
    for (const h of this.hulls) h.setEnabled(mode === "hull");
    this.post.setActive(mode === "post");
  }

  material(style: InkStyle): ShaderMaterial {
    return this.mats[style];
  }

  addMesh(src: Mesh, style: InkStyle = "ink"): Mesh | null {
    this.post.track(src);
    const geomId = src.geometry ? src.geometry.uniqueId : -1;
    let tpl = this.templates.get(geomId);
    if (!tpl) {
      const built = buildHullTemplate(src, this.scene);
      if (!built) return null;
      tpl = built;
      this.templates.set(geomId, tpl);
    }
    const hull = tpl.clone(`${src.name}_ink`, src.parent, true);
    hull.position.copyFrom(src.position);
    hull.rotationQuaternion = src.rotationQuaternion ? src.rotationQuaternion.clone() : null;
    hull.rotation.copyFrom(src.rotation);
    hull.scaling.copyFrom(src.scaling);
    src.onDisposeObservable.addOnce(() => hull.dispose());
    hull.sideOrientation = src.sideOrientation;
    hull.skeleton = src.skeleton;
    hull.numBoneInfluencers = src.numBoneInfluencers;
    hull.updatePoseMatrix(src.getPoseMatrix());
    if (src.skeleton) hull.onBeforeRenderObservable.add(() => this.scene.resetCachedMaterial());
    hull.material = this.mats[style];
    hull.alwaysSelectAsActiveMesh = src.alwaysSelectAsActiveMesh;
    hull.isPickable = false;
    this.register(hull);
    return hull;
  }

  releaseTemplate(src: Mesh): void {
    const id = src.geometry ? src.geometry.uniqueId : -1;
    const tpl = this.templates.get(id);
    if (!tpl) return;
    tpl.dispose();
    this.templates.delete(id);
  }

  hullSourceFor(src: Mesh): Mesh | null {
    const tpl = buildHullTemplate(src, this.scene);
    if (!tpl) return null;
    tpl.material = this.mats.ink;
    tpl.sideOrientation = src.sideOrientation;
    tpl.setEnabled(true);
    return tpl;
  }

  addInstance(hull: InstancedMesh | null, body: AbstractMesh): void {
    this.post.track(body);
    if (hull) this.register(hull);
  }

  trackForPost(mesh: AbstractMesh): void {
    this.post.track(mesh);
  }

  private register(hull: AbstractMesh): void {
    this.hulls.add(hull);
    hull.setEnabled(this.mode === "hull");
    hull.onDisposeObservable.addOnce(() => this.hulls.delete(hull));
  }

  dispose(): void {
    this.post.dispose();
    for (const t of this.templates.values()) t.dispose();
    this.templates.clear();
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
