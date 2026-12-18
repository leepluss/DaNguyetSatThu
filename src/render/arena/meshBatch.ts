import { CreateBoxVertexData } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinderVertexData } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateIcoSphereVertexData } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const shapes = new Map<string, VertexData>();

function shape(key: string, make: () => VertexData): VertexData {
  let s = shapes.get(key);
  if (!s) shapes.set(key, (s = make()));
  return s;
}

export function unitBox(): VertexData {
  return shape("box", () => CreateBoxVertexData({ size: 1 }));
}

export function unitCone(taper: number, tessellation = 6): VertexData {
  const t = Math.round(taper * 20) / 20;
  return shape(`cone_${t}_${tessellation}`, () =>
    CreateCylinderVertexData({ height: 1, diameterBottom: 1, diameterTop: t, tessellation }),
  );
}

export function unitRock(): VertexData {
  return shape("rock", () => CreateIcoSphereVertexData({ radius: 1, subdivisions: 1, flat: true }));
}

const tmpQ = new Quaternion();
const tmpS = new Vector3();
const tmpT = new Vector3();
const UP = new Vector3(0, 1, 0);

export function trs(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number, out = new Matrix()): Matrix {
  Quaternion.RotationYawPitchRollToRef(ry, rx, rz, tmpQ);
  tmpS.set(sx, sy, sz);
  tmpT.set(x, y, z);
  return Matrix.ComposeToRef(tmpS, tmpQ, tmpT, out);
}

export function segment(a: Vector3, b: Vector3, w: number, out = new Matrix()): Matrix {
  const d = b.subtract(a);
  const len = d.length();
  if (len < 1e-5) return trs(a.x, a.y, a.z, 0, 0, 0, w, 1e-3, w, out);
  d.scaleInPlace(1 / len);
  Quaternion.FromUnitVectorsToRef(UP, d, tmpQ);
  tmpS.set(w, len, w);
  tmpT.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return Matrix.ComposeToRef(tmpS, tmpQ, tmpT, out);
}

export class MeshBatch {
  private readonly pos: number[] = [];
  private readonly nrm: number[] = [];
  private readonly uv: number[] = [];
  private readonly col: number[] = [];
  private readonly idx: number[] = [];
  private readonly p = new Vector3();
  private readonly n = new Vector3();
  private readonly normalMat = new Matrix();
  private readonly inv = new Matrix();

  get vertexCount(): number {
    return this.pos.length / 3;
  }

  add(vd: VertexData, m: Matrix, c: Rgb): void {
    const P = vd.positions!;
    const N = vd.normals!;
    const U = vd.uvs;
    const I = vd.indices!;
    const C = vd.colors;
    const cs = C ? C.length / (P.length / 3) : 0;
    const base = this.pos.length / 3;
    m.invertToRef(this.inv);
    this.inv.transposeToRef(this.normalMat);
    const nm = this.normalMat;
    for (let i = 0; i < P.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(P[i]!, P[i + 1]!, P[i + 2]!, m, this.p);
      Vector3.TransformNormalFromFloatsToRef(N[i]!, N[i + 1]!, N[i + 2]!, nm, this.n);
      this.n.normalize();
      this.pos.push(this.p.x, this.p.y, this.p.z);
      this.nrm.push(this.n.x, this.n.y, this.n.z);
      if (C) {
        const k = (i / 3) * cs;
        this.col.push(c.r * C[k]!, c.g * C[k + 1]!, c.b * C[k + 2]!, 1);
      } else this.col.push(c.r, c.g, c.b, 1);
    }
    const vc = P.length / 3;
    if (U && U.length >= vc * 2) for (let i = 0; i < vc * 2; i++) this.uv.push(U[i]!);
    else for (let i = 0; i < vc; i++) this.uv.push(0, 0);
    const flip = m.determinant() < 0;
    for (let i = 0; i < I.length; i += 3) {
      if (flip) this.idx.push(base + I[i]!, base + I[i + 2]!, base + I[i + 1]!);
      else this.idx.push(base + I[i]!, base + I[i + 1]!, base + I[i + 2]!);
    }
  }

  build(name: string, scene: Scene): Mesh | null {
    if (this.idx.length === 0) return null;
    const vd = new VertexData();
    vd.positions = this.pos;
    vd.normals = this.nrm;
    vd.uvs = this.uv;
    vd.colors = this.col;
    vd.indices = this.idx;
    const mesh = new Mesh(name, scene);
    vd.applyToMesh(mesh, false);
    freezeStatic(mesh);
    return mesh;
  }
}

export function freezeStatic(m: Mesh): void {
  m.isPickable = false;
  m.freezeWorldMatrix();
  m.doNotSyncBoundingInfo = true;
}
