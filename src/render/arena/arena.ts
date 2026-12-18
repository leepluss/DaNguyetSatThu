import { Constants } from "@babylonjs/core/Engines/constants";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { applyMoodLight } from "../brightness";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import type { ChapterTheme } from "../../data/chapters";
import type { RoomKind } from "../../data/stages";
import { TORCH_FIRE_QUADS, type FireKit } from "../fx/fireKit";
import { createToonMaterial } from "../materials/toon";
import { dressRoom, type Dressing } from "./dress";
import { EnvMaterials } from "./envShaders";
import { createDetailTexture, createThemeFloor, createThemeOuter } from "./floorTextures";
import { Gate } from "./gate";
import { MeshBatch, freezeStatic, trs } from "./meshBatch";
import { MOODS, waterLook, type Mood } from "./mood";
import { layoutRoom } from "./roomLayout";
import { createGlowTexture } from "./textures";
import { PropLightPlugin } from "./propLight";
import { PropInstances, ThemeKit, type KitMaterials } from "./themeKit";

export const CLEAR_COLOR = new Color4(0.035, 0.045, 0.058, 1);

const FLOOR_TEX_SIZE = 37;
const PROP_BRIGHT = 1.55;
const TEX_BRIGHT = 2.4;

export interface RoomLook {
  halfSize: number;
  variant: number;
  kind: RoomKind;
}

export function createLights(scene: Scene): { hemi: HemisphericLight; sun: DirectionalLight } {
  const hemi = new HemisphericLight("hemi", new Vector3(0.15, 1, -0.25), scene);
  hemi.intensity = 0.62;
  hemi.diffuse = new Color3(0.62, 0.72, 0.92);
  hemi.groundColor = new Color3(0.1, 0.08, 0.09);
  hemi.specular = Color3.Black();
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.42), scene);
  sun.intensity = 1.05;
  sun.diffuse = new Color3(1, 0.93, 0.86);
  sun.specular = new Color3(0.3, 0.3, 0.3);
  return { hemi, sun };
}

function hiddenSource(m: Mesh): Mesh {
  m.position.y = -500;
  m.isVisible = false;
  m.isPickable = false;
  m.alwaysSelectAsActiveMesh = true;
  return m;
}

function paintFloorVignette(floor: Mesh): void {
  const pos = floor.getVerticesData(VertexBuffer.PositionKind)!;
  const colors = new Float32Array((pos.length / 3) * 4);
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 4) {
    const r = Math.max(Math.abs(pos[i]!), Math.abs(pos[i + 2]!)) * 2;
    const c = Math.hypot(pos[i]!, pos[i + 2]!) * 2;
    const k = 1 - 0.5 * Math.min(1, Math.max(0, (Math.max(r, c * 0.85) - 0.55) / 0.45)) ** 1.5;
    colors[j] = colors[j + 1] = colors[j + 2] = k;
    colors[j + 3] = 1;
  }
  floor.setVerticesData(VertexBuffer.ColorKind, colors, false);
}

export interface ArenaStats {
  theme: ChapterTheme;
  kitReady: boolean;
  kitLoadMs: number;
  propMeshes: number;
  propInstances: number;
  propTris: number;
  rootTris: number;
}

export class ArenaStage {
  readonly hemi: HemisphericLight;
  readonly sun: DirectionalLight;
  readonly shadowReceivers: Mesh[];
  private readonly scene: Scene;
  private readonly floor: Mesh;
  private readonly outer: Mesh;
  private readonly water: Mesh;
  private readonly floorMat: StandardMaterial;
  private readonly outerMat: StandardMaterial;
  private readonly propMat: StandardMaterial;
  private readonly rootMat: StandardMaterial;
  private readonly glowMat: StandardMaterial;
  private readonly env: EnvMaterials;
  private readonly torchSrc: Mesh;
  private readonly fire: FireKit;
  private readonly glowSrc: Mesh;
  private readonly puddleSrc: Mesh;
  private readonly gate: Gate;
  private readonly textures: { dispose(): void }[];
  private floorTex: DynamicTexture | null = null;
  private outerTex: DynamicTexture | null = null;
  private roomMeshes: Mesh[] = [];
  private roomRoot: TransformNode | null = null;
  private current: RoomLook | null = null;
  private time = 0;
  private thawed: StandardMaterial[] = [];
  private refreezeIn = 0;
  private hidden = false;
  private rebuildPending = false;
  private awake = false;
  private theme: ChapterTheme = "forest";
  private floorTheme: ChapterTheme | null = null;
  private kit: ThemeKit | null = null;
  private inst: PropInstances | null = null;
  private texMats: StandardMaterial[] = [];
  private texGlowMats: ShaderMaterial[] = [];
  private readonly baseLights: PropLightPlugin[] = [];
  private texLights: PropLightPlugin[] = [];
  private loading: Promise<void> | null = null;
  private detail = true;
  private rootTris = 0;
  private doorAt: { x: number; z: number } | null = null;
  private readonly listeners = new Set<(loading: boolean) => void>();

  constructor(scene: Scene, first: RoomLook, fire: FireKit) {
    this.scene = scene;
    this.fire = fire;
    const { hemi, sun } = createLights(scene);
    this.hemi = hemi;
    this.sun = sun;

    const detailTex = createDetailTexture(scene);
    detailTex.uScale = detailTex.vScale = 1;
    const glowTex = createGlowTexture(scene);
    this.textures = [detailTex, glowTex];

    this.floorMat = new StandardMaterial("arenaFloorMat", scene);
    this.floorMat.specularColor = Color3.Black();
    this.floor = CreateGround("arenaFloor", { width: 1, height: 1, subdivisions: 16 }, scene);
    paintFloorVignette(this.floor);
    this.floor.material = this.floorMat;
    this.floor.isPickable = false;

    this.outerMat = new StandardMaterial("arenaOuterMat", scene);
    this.outerMat.specularColor = Color3.Black();
    this.outer = CreateGround("arenaOuter", { width: 140, height: 140 }, scene);
    this.outer.position.y = -0.03;
    this.outer.material = this.outerMat;
    freezeStatic(this.outer);
    this.shadowReceivers = [this.floor, this.outer];

    this.env = new EnvMaterials(scene);
    this.water = CreateGround("arenaWater", { width: 140, height: 140 }, scene);
    this.water.position.y = -0.06;
    this.water.material = this.env.water;
    freezeStatic(this.water);
    this.water.setEnabled(false);
    this.puddleSrc = CreateGround("arenaPuddle", { width: 1, height: 1 }, scene);
    this.puddleSrc.material = this.env.puddle;
    this.puddleSrc.isPickable = false;
    this.puddleSrc.alwaysSelectAsActiveMesh = true;
    this.puddleSrc.setEnabled(false);

    this.propMat = createToonMaterial(scene, "arenaPropMat", detailTex, new Color3(1, 1, 1));
    this.propMat.emissiveColor = new Color3(0.035, 0.04, 0.05);
    this.rootMat = createToonMaterial(scene, "arenaRootMat", null, new Color3(1, 1, 1));
    this.baseLights.push(new PropLightPlugin(this.propMat), new PropLightPlugin(this.rootMat));
    for (const pl of this.baseLights) pl.gain = 0.35;

    this.torchSrc = hiddenSource(fire.createFire("torchFire", scene, TORCH_FIRE_QUADS, "silver", 13));

    this.glowMat = new StandardMaterial("torchGlowMat", scene);
    this.glowMat.disableLighting = true;
    this.glowMat.opacityTexture = glowTex;
    this.glowMat.alphaMode = Constants.ALPHA_ADD;
    this.glowMat.disableDepthWrite = true;
    this.glowMat.zOffset = -1;
    this.glowMat.fogEnabled = false;
    this.glowMat.backFaceCulling = false;
    this.glowSrc = hiddenSource(CreatePlane("torchGlow", { size: 1 }, scene));
    this.glowSrc.material = this.glowMat;

    this.gate = new Gate(scene, glowTex, fire);
    this.current = { ...first };
    this.applyFloorTheme();
    this.applyMood(first);
    this.fitFloor(first.halfSize, first.variant);
    this.rebuildPending = true;
  }

  get look(): RoomLook | null {
    return this.current;
  }

  get currentTheme(): ChapterTheme {
    return this.theme;
  }

  get isLoading(): boolean {
    return this.loading !== null;
  }

  onLoading(fn: (loading: boolean) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  wake(): void {
    this.awake = true;
  }

  setTheme(theme: ChapterTheme): Promise<void> {
    if (theme === this.theme && (this.kit || this.loading)) return this.loading ?? Promise.resolve();
    this.theme = theme;
    this.releaseKit();
    this.applyFloorTheme();
    if (this.current) this.applyMood(this.current);
    return this.ensureKit();
  }

  setDetail(on: boolean): void {
    if (on === this.detail) return;
    this.detail = on;
    if (this.current && !this.hidden && this.kit) this.rebuild(this.current);
  }

  build(look: RoomLook): void {
    this.doorAt = null;
    this.rebuild(look);
  }

  private rebuild(look: RoomLook): void {
    this.awake = true;
    this.rebuildPending = false;
    this.clearRoom();
    this.current = { ...look };
    const H = look.halfSize;
    const layout = layoutRoom(H, look.variant, look.kind, this.theme);
    this.applyMood(look);
    this.fitFloor(H, look.variant);
    for (const mat of [this.outerMat, this.propMat, this.rootMat, ...this.texMats]) if (!mat.isFrozen) this.thaw(mat);
    const root = new TransformNode("room", this.scene);
    this.roomRoot = root;
    const inst = this.inst;
    if (!inst) {
      void this.ensureKit();
      this.gate.setRoom(layout.wallLine, false, null, this.theme, 0);
      return;
    }
    inst.begin();
    const roots = new MeshBatch();
    const dressing = dressRoom(inst, layout, roots, this.detail);
    this.gate.setRoom(layout.wallLine, layout.hasGate, inst, this.theme, look.variant ^ 0x2b2b);
    if (this.doorAt) this.gate.open(this.doorAt.x, this.doorAt.z);
    inst.commit();
    this.rootTris = 0;
    const rm = roots.build("roomRoots", this.scene);
    if (rm) {
      rm.material = this.rootMat;
      this.roomMeshes.push(rm);
      this.rootTris = rm.getTotalIndices() / 3;
    }
    this.placeLights(dressing, layout.halfSize, look.kind, root);
    this.placePuddles(dressing);
  }

  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    this.floor.setEnabled(!hidden);
    this.outer.setEnabled(!hidden && this.theme !== "sunken");
    this.water.setEnabled(!hidden && this.theme === "sunken");
    this.gate.setEnabled(!hidden);
    if (hidden) {
      this.clearRoom();
      this.inst?.hide();
      this.puddleSrc.setEnabled(false);
      this.gate.setRoom(0, false, null, this.theme, 0);
      this.rebuildPending = false;
      return;
    }
    if (this.current) {
      this.applyMood(this.current);
      this.rebuildPending = true;
    }
  }

  get isHidden(): boolean {
    return this.hidden;
  }

  openDoor(x: number, z: number): void {
    this.doorAt = { x, z };
    this.gate.open(x, z);
  }

  get doorOpen(): boolean {
    return this.gate.isOpen;
  }

  update(dt: number, focus: { x: number; z: number } | null = null): void {
    if (this.hidden) return;
    if (this.rebuildPending && this.current && this.awake) this.rebuild(this.current);
    this.time += dt;
    if (this.refreezeIn > 0 && --this.refreezeIn === 0) {
      for (const m of this.thawed) m.freeze();
      this.thawed = [];
    }
    this.env.update(dt, this.scene);
    this.gate.update(dt, focus);
  }

  stats(): ArenaStats {
    const s = this.inst?.stats() ?? { meshes: 0, instances: 0, tris: 0 };
    return {
      theme: this.theme,
      kitReady: !!this.kit,
      kitLoadMs: Math.round(this.kit?.loadMs ?? 0),
      propMeshes: s.meshes,
      propInstances: s.instances,
      propTris: Math.round(s.tris),
      rootTris: this.rootTris,
    };
  }

  dispose(): void {
    this.clearRoom();
    this.releaseKit();
    this.gate.dispose();
    for (const m of [this.floor, this.outer, this.water, this.puddleSrc, this.torchSrc, this.glowSrc]) m.dispose();
    for (const m of [this.floorMat, this.outerMat, this.propMat, this.rootMat, this.glowMat]) m.dispose();
    this.env.dispose();
    for (const t of this.textures) t.dispose();
    this.floorTex?.dispose();
    this.outerTex?.dispose();
    this.hemi.dispose();
    this.sun.dispose();
  }

  private ensureKit(): Promise<void> {
    if (this.kit) return Promise.resolve();
    if (this.loading) return this.loading;
    const theme = this.theme;
    for (const fn of this.listeners) fn(true);
    const p = ThemeKit.load(this.scene, theme).then(
      (kit) => {
        if (this.theme !== theme) return;
        this.kit = kit;
        this.texMats = kit.atlases.map((t, k) => {
          const m = createToonMaterial(this.scene, `arenaTexProps_${theme}_${k}`, t, new Color3(1, 1, 1));
          m.specularColor = Color3.Black();
          m.emissiveColor = new Color3(0.045, 0.048, 0.058);
          this.texLights.push(new PropLightPlugin(m));
          return m;
        });
        this.texGlowMats = kit.atlases.map((t, k) => this.env.createAtlasGlow(t, `arenaTexGlow_${theme}_${k}`));
        const mats: KitMaterials = { solid: this.propMat, glow: this.env.glow, tex: this.texMats, texGlow: this.texGlowMats };
        this.inst = new PropInstances(this.scene, kit, mats);
        if (this.current) this.applyMood(this.current);
        if (this.current && !this.hidden && this.awake) this.rebuild(this.current);
      },
      (err: unknown) => console.error(`[arena] Không nạp được bộ đạo cụ ${theme}, phòng chỉ có sàn.`, err),
    );
    const done = p.finally(() => {
      if (this.loading === done) this.loading = null;
      for (const fn of this.listeners) fn(false);
    });
    this.loading = done;
    return done;
  }

  private releaseKit(): void {
    this.clearRoom();
    this.inst?.dispose();
    this.inst = null;
    this.thawed = this.thawed.filter((m) => !this.texMats.includes(m));
    this.texLights = [];
    for (const m of this.texMats) m.dispose(false, false);
    for (const m of this.texGlowMats) this.env.releaseAtlasGlow(m);
    this.texMats = [];
    this.texGlowMats = [];
    this.kit?.dispose();
    this.kit = null;
    this.loading = null;
    this.gate.setRoom(0, false, null, this.theme, 0);
  }

  private clearRoom(): void {
    for (const m of this.roomMeshes) m.dispose();
    this.roomMeshes = [];
    this.roomRoot?.dispose(false, false);
    this.roomRoot = null;
    this.puddleSrc.setEnabled(false);
  }

  private applyFloorTheme(): void {
    if (this.floorTheme === this.theme) return;
    this.floorTheme = this.theme;
    this.floorTex?.dispose();
    this.outerTex?.dispose();
    this.floorTex = createThemeFloor(this.scene, FLOOR_TEX_SIZE, this.theme);
    this.outerTex = createThemeOuter(this.scene, this.theme);
    this.outerTex.uScale = this.outerTex.vScale = 18;
    this.thaw(this.floorMat).diffuseTexture = this.floorTex;
    this.thaw(this.outerMat).diffuseTexture = this.outerTex;
    this.thaw(this.propMat);
    const sunken = this.theme === "sunken";
    this.outer.setEnabled(!this.hidden && !sunken);
    this.water.setEnabled(!this.hidden && sunken);
  }

  private fitFloor(H: number, variant: number): void {
    const size = H * 2 + 0.4;
    const f = this.floor;
    f.unfreezeWorldMatrix();
    f.doNotSyncBoundingInfo = false;
    f.scaling.set(size, 1, size);
    f.freezeWorldMatrix();
    f.doNotSyncBoundingInfo = true;
    this.thaw(this.floorMat);
    const tex = this.floorTex;
    if (tex) {
      const k = Math.min(1, size / FLOOR_TEX_SIZE);
      tex.uScale = tex.vScale = k;
      tex.uOffset = tex.vOffset = (1 - k) / 2;
      tex.wAng = ((variant & 3) * Math.PI) / 2;
    }
  }

  private applyMood(look: RoomLook): void {
    const m: Mood = MOODS[this.theme][look.kind] ?? MOODS[this.theme].normal;
    applyMoodLight(this.scene, this.hemi, this.sun, m);
    this.fire.setPalette(this.torchSrc, m.firePalette);
    this.thaw(this.glowMat).emissiveColor = m.glow.clone();
    this.thaw(this.propMat).diffuseColor = m.propTint.scale(PROP_BRIGHT);
    for (const t of this.texMats) this.thaw(t).diffuseColor = m.propTint.scale(TEX_BRIGHT);
    for (const pl of this.baseLights) pl.set(m.propFill, m.propRim);
    for (const pl of this.texLights) pl.set(m.propFill, m.propRim);
    this.env.setGlow(m.glowRamp, m.glowIntensity, 1.3, 0.22, 0.35);
    const w = waterLook(this.theme, look.kind);
    this.env.setWater(w.outer, w.puddle);
    this.gate.setColor(m.door);
  }

  private thaw(mat: StandardMaterial): StandardMaterial {
    if (mat.isFrozen) mat.unfreeze();
    if (!this.thawed.includes(mat)) this.thawed.push(mat);
    this.refreezeIn = 3;
    return mat;
  }

  private placeLights(d: Dressing, H: number, kind: RoomKind, root: TransformNode): void {
    let n = 0;
    for (const p of d.lights) {
      const id = n++;
      if (p.fire) {
        const f = this.torchSrc.createInstance(`torch_${id}`);
        f.parent = root;
        f.position.set(p.x, p.y - 0.15, p.z);
        f.scaling.setAll(0.62);
        f.isPickable = false;
      }
      const halo = this.glowSrc.createInstance(`halo_${id}`);
      halo.parent = root;
      halo.position.set(p.x, p.y + 0.35, p.z);
      halo.billboardMode = TransformNode.BILLBOARDMODE_ALL;
      halo.scaling.setAll(p.fire ? 2.6 : 3.4);
      const g = this.glowSrc.createInstance(`floorGlow_${id}`);
      g.parent = root;
      const len = Math.hypot(p.x, p.z) || 1;
      g.position.set(p.x - (p.x / len) * 1.6, 0.03, p.z - (p.z / len) * 1.6);
      g.rotation.x = Math.PI / 2;
      g.scaling.setAll(7.5);
      g.isPickable = false;
    }
    for (const gl of d.floorGlows) {
      const g = this.glowSrc.createInstance(`propGlow_${n++}`);
      g.parent = root;
      g.position.set(gl.x, 0.04, gl.z);
      g.rotation.x = Math.PI / 2;
      g.scaling.setAll(gl.s);
      g.isPickable = false;
    }
    if (kind === "boss") {
      const g = this.glowSrc.createInstance("bossSigilGlow");
      g.parent = root;
      g.position.set(0, 0.03, 0);
      g.rotation.x = Math.PI / 2;
      g.scaling.setAll(Math.min(16, H * 0.9));
    }
  }

  private placePuddles(d: Dressing): void {
    const n = d.puddles.length;
    if (!n) {
      this.puddleSrc.setEnabled(false);
      return;
    }
    const buf = new Float32Array(n * 16);
    const m = new Matrix();
    d.puddles.forEach((p, i) => {
      trs(p.x, 0.025, p.z, 0, p.rot, 0, p.w, 1, p.d, m);
      m.copyToArray(buf, i * 16);
    });
    this.puddleSrc.thinInstanceSetBuffer("matrix", buf, 16, true);
    this.puddleSrc.setEnabled(true);
  }
}
