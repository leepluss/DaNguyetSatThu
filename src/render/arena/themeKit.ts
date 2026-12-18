import "@babylonjs/core/Meshes/thinInstanceMesh";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { Material } from "@babylonjs/core/Materials/material";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { ChapterTheme } from "../../data/chapters";
import { MeshBatch, type Rgb } from "./meshBatch";

export interface KitPart {
  key: string;
  solid: VertexData | null;
  glow: VertexData | null;
  tex: VertexData | null;
  texGlow: VertexData | null;
  atlas: number;
  min: Vector3;
  max: Vector3;
  pivot: Vector3;
  tris: number;
}

export const KIT_DIR = `${import.meta.env.BASE_URL}assets/env/arena/`;

export class ThemeKit {
  readonly theme: ChapterTheme;
  private readonly parts = new Map<string, KitPart>();
  loadMs = 0;
  readonly atlases: Texture[] = [];

  private constructor(theme: ChapterTheme) {
    this.theme = theme;
  }

  static async load(scene: Scene, theme: ChapterTheme): Promise<ThemeKit> {
    const t0 = performance.now();
    const kit = new ThemeKit(theme);
    const c = await LoadAssetContainerAsync(`${KIT_DIR}${theme}.glb`, scene);
    let atlasCount = 0;
    try {
      for (const m of c.meshes) {
        if (!(m instanceof Mesh) || m.getTotalVertices() === 0) continue;
        const name = m.name;
        const tm = /^(.+)@(tex|glow)(\d+)$/.exec(name);
        const isGlow = name.endsWith("__glow");
        const key = tm ? tm[1]! : isGlow ? name.slice(0, -6) : name;
        m.computeWorldMatrix(true);
        const world = m.getWorldMatrix().clone();
        const pivot = m.getAbsolutePosition().clone();
        const vd = bakeVertexData(m, world, pivot);
        if (tm) orientByNormals(vd);
        let part = kit.parts.get(key);
        if (!part) {
          part = { key, solid: null, glow: null, tex: null, texGlow: null, atlas: 0, min: new Vector3(Infinity, Infinity, Infinity), max: new Vector3(-Infinity, -Infinity, -Infinity), pivot, tris: 0 };
          kit.parts.set(key, part);
        }
        if (tm) {
          part.atlas = Number(tm[3]);
          atlasCount = Math.max(atlasCount, part.atlas + 1);
          if (tm[2] === "glow") part.texGlow = vd;
          else part.tex = vd;
        } else if (isGlow) part.glow = vd;
        else part.solid = vd;
        part.tris += vd.indices!.length / 3;
        const P = vd.positions!;
        for (let i = 0; i < P.length; i += 3) {
          part.min.minimizeInPlaceFromFloats(P[i]!, P[i + 1]!, P[i + 2]!);
          part.max.maximizeInPlaceFromFloats(P[i]!, P[i + 1]!, P[i + 2]!);
        }
      }
    } finally {
      c.dispose();
    }
    await Promise.all(
      Array.from({ length: atlasCount }, (_, k) => {
        return new Promise<void>((resolve) => {
          const t = new Texture(`${KIT_DIR}${theme}_atlas${k}.webp`, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, () => resolve(), (msg) => {
            console.error(`[arena] Không nạp được atlas ${theme} ${k}`, msg);
            resolve();
          });
          t.anisotropicFilteringLevel = 4;
          kit.atlases[k] = t;
        });
      }),
    );
    kit.loadMs = performance.now() - t0;
    return kit;
  }

  dispose(): void {
    for (const t of this.atlases) t.dispose();
    this.atlases.length = 0;
  }

  part(key: string): KitPart | undefined {
    return this.parts.get(key);
  }

  has(key: string): boolean {
    return this.parts.has(key);
  }

  get keys(): string[] {
    return [...this.parts.keys()];
  }
}

function orientByNormals(vd: VertexData): void {
  const P = vd.positions!, N = vd.normals!, I = vd.indices!;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t]!, b = I[t + 1]!, c = I[t + 2]!;
    const ux = P[b * 3]! - P[a * 3]!, uy = P[b * 3 + 1]! - P[a * 3 + 1]!, uz = P[b * 3 + 2]! - P[a * 3 + 2]!;
    const vx = P[c * 3]! - P[a * 3]!, vy = P[c * 3 + 1]! - P[a * 3 + 1]!, vz = P[c * 3 + 2]! - P[a * 3 + 2]!;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const nx = N[a * 3]! + N[b * 3]! + N[c * 3]!, ny = N[a * 3 + 1]! + N[b * 3 + 1]! + N[c * 3 + 1]!, nz = N[a * 3 + 2]! + N[b * 3 + 2]! + N[c * 3 + 2]!;
    if (cx * nx + cy * ny + cz * nz > 0) {
      I[t + 1] = c;
      I[t + 2] = b;
    }
  }
}

function bakeVertexData(m: Mesh, world: Matrix, pivot: Vector3): VertexData {
  const pos = m.getVerticesData(VertexBuffer.PositionKind)!;
  const nrm = m.getVerticesData(VertexBuffer.NormalKind);
  const uv = m.getVerticesData(VertexBuffer.UVKind);
  const col = m.getVerticesData(VertexBuffer.ColorKind);
  const idx = m.getIndices()!;
  const n = pos.length / 3;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const C = new Float32Array(n * 4);
  const nm = new Matrix();
  world.invertToRef(nm);
  nm.transposeToRef(nm);
  const v = new Vector3();
  const cStride = col ? col.length / n : 0;
  for (let i = 0; i < n; i++) {
    Vector3.TransformCoordinatesFromFloatsToRef(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, world, v);
    P[i * 3] = v.x - pivot.x;
    P[i * 3 + 1] = v.y - pivot.y;
    P[i * 3 + 2] = v.z - pivot.z;
    if (nrm) {
      Vector3.TransformNormalFromFloatsToRef(nrm[i * 3]!, nrm[i * 3 + 1]!, nrm[i * 3 + 2]!, nm, v);
      v.normalize();
      N[i * 3] = v.x;
      N[i * 3 + 1] = v.y;
      N[i * 3 + 2] = v.z;
    }
    C[i * 4] = col ? col[i * cStride]! : 1;
    C[i * 4 + 1] = col ? col[i * cStride + 1]! : 1;
    C[i * 4 + 2] = col ? col[i * cStride + 2]! : 1;
    C[i * 4 + 3] = 1;
  }
  const I = new Uint32Array(idx.length);
  const flip = world.determinant() < 0;
  for (let i = 0; i < idx.length; i += 3) {
    I[i] = idx[i]!;
    I[i + 1] = flip ? idx[i + 2]! : idx[i + 1]!;
    I[i + 2] = flip ? idx[i + 1]! : idx[i + 2]!;
  }
  const vd = new VertexData();
  vd.positions = P;
  vd.normals = N;
  vd.colors = C;
  vd.uvs = uv ? new Float32Array(uv) : new Float32Array(n * 2);
  vd.indices = I;
  return vd;
}

export type PartKind = "solid" | "glow" | "tex" | "texGlow";
const PART_KINDS: readonly PartKind[] = ["solid", "glow", "tex", "texGlow"];

export interface KitMaterials {
  solid: Material;
  glow: Material;
  tex: Material[];
  texGlow: Material[];
}

interface Slot {
  mesh: Mesh;
  vd: VertexData;
  matKey: string;
  material: Material;
  mats: number[];
  cols: number[];
}

const MERGE_MAX = 12;

const WHITE: Rgb = { r: 1, g: 1, b: 1 };

export class PropInstances {
  private readonly scene: Scene;
  private readonly kit: ThemeKit;
  private readonly mats: KitMaterials;
  private readonly slots = new Map<string, Slot>();
  private readonly tmp = new Matrix();
  private merged: Mesh[] = [];

  constructor(scene: Scene, kit: ThemeKit, mats: KitMaterials) {
    this.scene = scene;
    this.kit = kit;
    this.mats = mats;
  }

  get theme(): ChapterTheme {
    return this.kit.theme;
  }

  part(key: string): KitPart | undefined {
    return this.kit.part(key);
  }

  materialOf(part: KitPart, kind: PartKind): Material {
    if (kind === "tex") return this.mats.tex[part.atlas] ?? this.mats.solid;
    if (kind === "texGlow") return this.mats.texGlow[part.atlas] ?? this.mats.glow;
    return kind === "glow" ? this.mats.glow : this.mats.solid;
  }

  pieces(key: string): { kind: PartKind; vd: VertexData; material: Material }[] {
    const part = this.kit.part(key);
    if (!part) return [];
    const out: { kind: PartKind; vd: VertexData; material: Material }[] = [];
    for (const kind of PART_KINDS) {
      const vd = part[kind];
      if (vd) out.push({ kind, vd, material: this.materialOf(part, kind) });
    }
    return out;
  }

  begin(): void {
    for (const s of this.slots.values()) {
      s.mats.length = 0;
      s.cols.length = 0;
    }
  }

  add(key: string, m: Matrix, tint: Rgb = WHITE, kinds: readonly PartKind[] = PART_KINDS): boolean {
    const part = this.kit.part(key);
    if (!part) return false;
    for (const kind of kinds) {
      const vd = part[kind];
      if (!vd) continue;
      const s = this.slot(key, kind, part, vd);
      const base = s.mats.length;
      s.mats.length += 16;
      m.copyToArray(s.mats, base);
      s.cols.push(tint.r, tint.g, tint.b, 1);
    }
    return true;
  }

  commit(): void {
    this.disposeMerged();
    const batches = new Map<string, { batch: MeshBatch; material: Material }>();
    const m = new Matrix();
    const c = { r: 1, g: 1, b: 1 };
    for (const s of this.slots.values()) {
      const n = s.cols.length / 4;
      if (n === 0 || n <= MERGE_MAX) {
        s.mesh.setEnabled(false);
        if (n === 0) continue;
        let b = batches.get(s.matKey);
        if (!b) batches.set(s.matKey, (b = { batch: new MeshBatch(), material: s.material }));
        for (let i = 0; i < n; i++) {
          Matrix.FromArrayToRef(s.mats, i * 16, m);
          c.r = s.cols[i * 4]!;
          c.g = s.cols[i * 4 + 1]!;
          c.b = s.cols[i * 4 + 2]!;
          b.batch.add(s.vd, m, c);
        }
        continue;
      }
      s.mesh.thinInstanceSetBuffer("matrix", new Float32Array(s.mats), 16, true);
      s.mesh.thinInstanceSetBuffer("color", new Float32Array(s.cols), 4, true);
      s.mesh.setEnabled(true);
    }
    for (const [k, b] of batches) {
      const mesh = b.batch.build(`kit_${this.kit.theme}_merged_${k}`, this.scene);
      if (!mesh) continue;
      mesh.material = b.material;
      mesh.alwaysSelectAsActiveMesh = true;
      this.merged.push(mesh);
    }
  }

  private disposeMerged(): void {
    for (const m of this.merged) m.dispose();
    this.merged = [];
  }

  stats(): { meshes: number; instances: number; tris: number } {
    let meshes = 0, instances = 0, tris = 0;
    for (const s of this.slots.values()) {
      const n = s.cols.length / 4;
      instances += n;
      if (!n || !s.mesh.isEnabled()) continue;
      meshes++;
      tris += (s.mesh.getTotalIndices() / 3) * n;
    }
    for (const m of this.merged) {
      meshes++;
      tris += m.getTotalIndices() / 3;
    }
    return { meshes, instances, tris };
  }

  hide(): void {
    for (const s of this.slots.values()) s.mesh.setEnabled(false);
    this.disposeMerged();
  }

  dispose(): void {
    this.disposeMerged();
    for (const s of this.slots.values()) s.mesh.dispose();
    this.slots.clear();
  }

  get scratch(): Matrix {
    return this.tmp;
  }

  private slot(key: string, kind: PartKind, part: KitPart, vd: VertexData): Slot {
    const name = `${key}#${kind}`;
    let s = this.slots.get(name);
    if (s) return s;
    const material = this.materialOf(part, kind);
    const mesh = new Mesh(`kit_${this.kit.theme}_${name}`, this.scene);
    vd.applyToMesh(mesh, false);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    mesh.freezeWorldMatrix();
    mesh.setEnabled(false);
    const matKey = kind === "tex" || kind === "texGlow" ? `${kind}${part.atlas}` : kind;
    s = { mesh, vd, matKey, material, mats: [], cols: [] };
    this.slots.set(name, s);
    return s;
  }
}
