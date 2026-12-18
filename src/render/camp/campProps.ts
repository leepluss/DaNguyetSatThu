import { CreatePlaneVertexData } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { Matrix } from "@babylonjs/core/Maths/math.vector";
import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { NpcId } from "../../data/story";
import { type MeshBatch, type Rgb, trs } from "../arena/meshBatch";
import { seeded } from "../arena/textures";
import type { CampKit, KitBatch, KitLayer, Tint } from "./campKit";

export const FIRE_POS = { x: 1.6, z: 0.6 };

export const FORGE_POS = { x: -3.3, y: 1.0, z: 4.55 };

export interface NpcSpot {
  id: NpcId;
  x: number;
  z: number;
  faceX: number;
  faceZ: number;
  height: number;
  girth?: number;
}

export const NPC_SPOTS: readonly NpcSpot[] = [
  { id: "smith", x: -1.95, z: 2.9, faceX: -0.3, faceZ: -3, height: 1.84, girth: 1.06 },
  { id: "merchant", x: 2.2, z: 5.9, faceX: 0.6, faceZ: 0, height: 1.68 },
  { id: "keeper", x: 4.55, z: 3.55, faceX: 1.4, faceZ: -2, height: 1.9 },
];

export interface CampBatches {
  solid: KitBatch;
  tex: KitBatch[];
  warm: KitBatch;
  cold: KitBatch;
  decal: MeshBatch;
  shade: MeshBatch;
}

interface Place {
  id: string;
  x: number;
  z: number;
  rot?: number;
  s?: number;
  y?: number;
  tx?: number;
  tz?: number;
  tint?: Tint;
  as?: KitLayer;
  shadow?: number;
}

const t = (r: number, g: number, b: number): Tint => ({ r, g, b });
const DARK = t(0.78, 0.76, 0.8);
const WOOD = t(0.9, 0.84, 0.82);
const COAL = t(1, 0.55, 0.3);
const LOGS = t(0.62, 0.55, 0.55);
const STONE = t(0.6, 0.62, 0.7);

const FIRE_PIT: Place[] = [
  { id: "mFirePit", x: FIRE_POS.x, z: FIRE_POS.z, rot: 20, s: 0.95 },
  { id: "rockA", x: FIRE_POS.x + 0.1, z: FIRE_POS.z + 0.05, rot: 10, s: 0.38, as: "warm", tint: COAL },
  { id: "mFirewood", x: 2.9, z: -0.2, rot: 70, s: 0.85, tint: LOGS, shadow: 0.7 },
  { id: "mLog", x: 3.1, z: 1.9, rot: 145, s: 0.8, tint: LOGS, shadow: 0.8 },
  { id: "mLog", x: 0.2, z: 2.0, rot: 95, s: 0.75, tint: LOGS, shadow: 0.7 },
];

const SMITH: Place[] = [
  { id: "mForge", x: -3.5, z: 4.9, rot: 35, s: 0.85, tint: t(0.72, 0.68, 0.7), shadow: 1.5 },
  { id: "mRack", x: -0.35, z: 4.3, rot: -10, s: 1.0, shadow: 0.8 },
];

const MERCHANT: Place[] = [
  { id: "mCart", x: 3.55, z: 7.2, rot: -60, shadow: 1.3 },
  { id: "mCrates", x: 0.85, z: 7.5, rot: 10, s: 0.9, shadow: 1.1 },
  { id: "mChest", x: 3.0, z: 5.8, rot: -25, s: 1.0, shadow: 0.6 },
  { id: "mLantern", x: 4.45, z: 6.1, rot: -90, shadow: 0.4 },
];

const KEEPER: Place[] = [
  { id: "mAltar", x: 5.55, z: 4.65, rot: -40, s: 1.0, shadow: 1.0 },
  { id: "candles", x: 5.0, z: 3.35, rot: 30, s: 0.9 },
  { id: "candles", x: 6.25, z: 3.75, rot: 120, s: 0.75 },
  { id: "mRock", x: 6.6, z: 5.6, rot: 40, s: 0.75, tint: STONE },
];

const TENT: Place[] = [
  { id: "mTent", x: -1.25, z: 7.15, rot: 10, s: 0.95, shadow: 1.8 },
  { id: "mBanner", x: 0.55, z: 6.3, rot: -15, s: 0.9 },
];

const SCATTER: Place[] = [
  { id: "mRock", x: -3.7, z: -0.9, rot: 30, s: 0.7, tint: STONE },
  { id: "grass", x: -2.9, z: -1.4, rot: 10, s: 0.9, tint: t(0.7, 0.75, 0.8) },
  { id: "mushTan", x: -2.2, z: -1.6, rot: 0, s: 0.9 },
  { id: "grass", x: 3.3, z: -1.9, rot: 60, s: 0.8, tint: t(0.7, 0.75, 0.8) },
  { id: "mushRed", x: 4.4, z: -0.9, rot: 80, s: 0.8 },
  { id: "stumpOld", x: 0.9, z: 3.4, rot: 20, s: 1.0, tint: WOOD, shadow: 0.5 },
  { id: "mushTan", x: 0.55, z: 3.75, rot: 200, s: 0.8 },
  { id: "mRock", x: -4.7, z: 4.4, rot: 10, s: 0.9, tint: STONE },
  { id: "bush", x: -4.8, z: 6.9, rot: 0, s: 1.3, tint: t(0.65, 0.7, 0.8) },
  { id: "bush", x: 5.8, z: 6.8, rot: 60, s: 1.2, tint: t(0.65, 0.7, 0.8) },
  { id: "grass", x: 4.9, z: 1.6, rot: 0, s: 0.8, tint: t(0.65, 0.7, 0.8) },
  { id: "grass", x: -1.2, z: 4.6, rot: 0, s: 0.7, tint: t(0.65, 0.7, 0.8) },
  { id: "mushRed", x: -0.6, z: 6.6, rot: 0, s: 1.0 },
  { id: "mushTan", x: 6.3, z: 2.6, rot: 0, s: 1.0 },
  { id: "stumpK", x: -5.4, z: 2.0, rot: 0, s: 1.1, tint: WOOD },
  { id: "mushRed", x: -5.1, z: 2.5, rot: 0, s: 0.9 },
];

function isMush(id: string): boolean {
  return id === "mushRed" || id === "mushTan";
}

const NEAR_TREES: [string, number, number, number][] = [
  ["mDeadTree", -5.6, 8.4, 1.05], ["mDeadTree", -1.8, 10.2, 1.2], ["mDeadTree", 2.4, 10.4, 1.15], ["mDeadTree", 6.6, 8.6, 1.1],
  ["mDeadTree", 8.0, 3.6, 0.95], ["mDeadTree", -7.4, 4.0, 1.0], ["deadSmall", -6.6, -0.8, 1.6], ["deadMedium", 7.6, -0.9, 1.5],
  ["pineDark", 10.0, 9.5, 1.1], ["pineDark", -10.2, 10.0, 1.15], ["thinDark", 0.4, 13.6, 1.4], ["pineDark", -4.4, 14.0, 1.2], ["thinDark", 5.2, 13.6, 1.5],
];

function places(): Place[] {
  const out: Place[] = [...FIRE_PIT, ...SMITH, ...MERCHANT, ...KEEPER, ...TENT, ...SCATTER];
  const rnd = seeded(2027);
  for (const [id, x, z, s] of NEAR_TREES) {
    const p: Place = { id, x, z, rot: rnd() * 360, s, shadow: 0 };
    if (id !== "mDeadTree") p.tint = t(0.62, 0.6, 0.66);
    out.push(p);
  }
  const far = ["pineDark", "deadLarge", "pineDark", "thinDark", "deadMedium", "pineB"];
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * (0.0 + rnd() * 1.0);
    const r = 15 + rnd() * 26;
    const id = far[i % far.length]!;
    const k = 0.5 - (r - 15) / 80;
    out.push({ id, x: Math.cos(a) * r * 1.25, z: Math.sin(a) * r + 1, rot: rnd() * 360, s: 1.1 + rnd() * 0.7, tint: t(k, k * 1.02, k * 1.15) });
  }
  const rocks = ["rockA", "rockB", "rockD"];
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, r = 2.6 + rnd() * 4.8;
    const x = Math.cos(a) * r, z = Math.sin(a) * r + 1.6;
    if (z < -0.8 && Math.abs(x) < 3) continue;
    out.push({ id: rocks[i % rocks.length]!, x, z, rot: rnd() * 360, s: 0.25 + rnd() * 0.3, tint: DARK });
  }
  return out;
}

export function campPlacementIds(): string[] {
  return [...new Set(places().map((p) => p.id))];
}

const M = new Matrix();
let plane: VertexData | null = null;
function unitPlane(): VertexData {
  return (plane ??= CreatePlaneVertexData({ size: 1 }));
}

function placeMatrix(p: Place): Matrix {
  const d = Math.PI / 180;
  const s = p.s ?? 1;
  return trs(p.x, p.y ?? 0, p.z, (p.tx ?? 0) * d, (p.rot ?? 0) * d, (p.tz ?? 0) * d, s, s, s, M);
}

function blob(b: MeshBatch, x: number, z: number, size: number, c: Rgb, y = 0.03): void {
  b.add(unitPlane(), trs(x, y, z, Math.PI / 2, 0, 0, size, size, 1, M), c);
}

const COLD_DECAL: Rgb = { r: 0.08, g: 0.17, b: 0.36 };
const WARM_DECAL: Rgb = { r: 0.42, g: 0.2, b: 0.06 };
const SHADE: Rgb = { r: 0, g: 0, b: 0 };

export function buildCampProps(kit: CampKit, bt: CampBatches): void {
  for (const p of places()) {
    const m = placeMatrix(p);
    const tex = p.as ? undefined : kit.textured(p.id);
    const solid = tex ? undefined : kit.get(p.id, "solid");
    if (tex) bt.tex[tex.atlas]?.add(tex.geom, m, p.tint);
    if (solid) (p.as === "warm" ? bt.warm : bt.solid).add(solid, m, p.tint);
    const warm = kit.get(p.id, "warm");
    if (warm) bt.warm.add(warm, m);
    const cold = kit.get(p.id, "cold");
    if (cold) bt.cold.add(cold, m);
    if (warm) blob(bt.decal, p.x, p.z, 1.6 * (p.s ?? 1), WARM_DECAL);
    if (isMush(p.id)) blob(bt.decal, p.x, p.z, 1.7 * (p.s ?? 1), COLD_DECAL);
    if (p.shadow) blob(bt.shade, p.x, p.z, p.shadow * 2.2, SHADE, 0.02);
  }
  blob(bt.decal, FORGE_POS.x, FORGE_POS.z, 2.8, WARM_DECAL);
  blob(bt.decal, 5.4, 4.5, 3.2, COLD_DECAL);
  for (const n of NPC_SPOTS) blob(bt.shade, n.x, n.z, 1.5, SHADE, 0.021);
}
