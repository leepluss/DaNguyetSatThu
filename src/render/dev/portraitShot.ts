import "@babylonjs/core/Animations/animatable";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { PointLight } from "@babylonjs/core/Lights/pointLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import type { NpcId } from "../../data/story";
import { PoseMixer } from "../anim/poseMixer";
import { CampNpc, loadNpcTemplate } from "../camp/campNpcs";
import { NPC_SPOTS } from "../camp/campProps";
import { HeroTemplate } from "../hero/heroAsset";
import { registerGltfLoader } from "../loaders";
import { buildHullTemplate, createInkHullMaterial } from "../outline/inkHull";
import { enemyFrame, loadEnemySubject } from "./portraitEnemy";
import type { EnemySubject } from "./portraitEnemy";

const params = new URLSearchParams(location.search);
const num = (k: string, d: number): number => {
  const v = Number(params.get(k));
  return params.has(k) && Number.isFinite(v) ? v : d;
};
const who = (params.get("who") ?? "hero") as "hero" | "enemy" | NpcId;
const arch = params.get("arch") ?? "swarm";
const SIZE = num("size", 384);
const RENDER = SIZE * 2;
const side = num("side", 1);

const canvas = document.getElementById("view") as HTMLCanvasElement;
canvas.width = canvas.height = RENDER;
canvas.style.width = canvas.style.height = `${RENDER / (window.devicePixelRatio || 1)}px`;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false, alpha: true, stencil: false });
engine.setHardwareScalingLevel(1);
registerGltfLoader();
const scene = new Scene(engine);
scene.clearColor = new Color4(0, 0, 0, 0);
scene.skipFrustumClipping = true;

const hemi = new HemisphericLight("pHemi", new Vector3(0, 1, 0), scene);
hemi.diffuse = new Color3(0.42, 0.3, 0.4);
hemi.groundColor = new Color3(0.16, 0.06, 0.07);
hemi.specular = Color3.Black();
hemi.intensity = num("amb", 0.55);
const fire = new PointLight("pFire", Vector3.Zero(), scene);
fire.diffuse = new Color3(1, 0.62, 0.34);
fire.specular = new Color3(0.3, 0.16, 0.08);
fire.intensity = num("key", 1.6);
fire.range = 12;
const rim = new DirectionalLight("pRim", new Vector3(0, -0.3, 1), scene);
rim.diffuse = new Color3(0.55, 0.62, 0.85);
rim.specular = Color3.Black();
rim.intensity = num("rim", 0.5);

if (who === "enemy") {
  hemi.diffuse = new Color3(0.62, 0.72, 0.92);
  hemi.groundColor = new Color3(0.14, 0.1, 0.12);
  hemi.intensity = num("amb", 0.72);
  fire.diffuse = new Color3(1, 0.86, 0.7);
  fire.intensity = num("key", 1.7);
  rim.diffuse = new Color3(0.6, 0.7, 1);
  rim.intensity = num("rim", 0.9);
}

const ink = createInkHullMaterial(scene, "portraitInk", new Color4(0.02, 0.015, 0.02, 1), num("ink", 0.008));
ink.setFloat("inkPush", num("push", 0.015));

const camera = new FreeCamera("pCam", new Vector3(0, 1.6, 3), scene);
camera.fov = num("fov", 0.42);
camera.minZ = 0.05;
camera.maxZ = 50;

function addHull(src: Mesh): void {
  const tpl = buildHullTemplate(src, scene);
  if (!tpl) return;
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
  hull.alwaysSelectAsActiveMesh = true;
  hull.isPickable = false;
  hull.setEnabled(true);
}

interface Subject {
  root: TransformNode;
  pose(): void;
  enemy?: EnemySubject;
}

async function loadSubject(): Promise<Subject> {
  if (who === "enemy") {
    const enemy = await loadEnemySubject(scene, arch, params);
    for (const m of enemy.meshes) addHull(m);
    return { root: enemy.root, pose: enemy.pose, enemy };
  }
  if (who === "hero") {
    const tpl = await HeroTemplate.load(scene);
    const inst = tpl.instantiate();
    for (const m of inst.meshes) addHull(m);
    const clip = tpl.clips.get(params.get("clip") ?? "idle_combat") ?? tpl.clips.get("idle_combat");
    const mixer = new PoseMixer(tpl.clips.all(), inst.findNode);
    const at = num("at", 0);
    return { root: inst.root, pose: () => clip && mixer.evaluate(clip, at, true, 0) };
  }
  const tpl = await loadNpcTemplate(scene, who);
  const base = NPC_SPOTS.find((s) => s.id === who);
  if (!tpl || !base) throw new Error(`Không nạp được ${who}`);
  const npc = new CampNpc(scene, tpl, { ...base, x: 0, z: 0, faceX: 0, faceZ: 1 }, ink, []);
  return { root: npc.root, pose: () => {} };
}

function headPoint(root: TransformNode): { head: Vector3; top: number; name: string } {
  const nodes = root.getDescendants(false) as TransformNode[];
  let top = -Infinity;
  for (const n of nodes) {
    const m = n as AbstractMesh;
    if (typeof m.getTotalVertices !== "function" || m.getTotalVertices() <= 0 || m.material === ink) continue;
    m.refreshBoundingInfo({ applySkeleton: true });
    top = Math.max(top, m.getBoundingInfo().boundingBox.maximumWorld.y);
  }
  const head = nodes.find((n) => /head/i.test(n.name) && !/(end|top|_ink)/i.test(n.name) && typeof n.getAbsolutePosition === "function");
  if (head) return { head: head.getAbsolutePosition().clone(), top, name: head.name };
  return { head: new Vector3(0, top - 0.15, 0), top, name: "(khung bao)" };
}

const frames = (n: number, each: () => void): Promise<void> =>
  new Promise((resolve) => {
    const step = (): void => {
      each();
      scene.render();
      if (--n <= 0) resolve();
      else window.setTimeout(step, 16);
    };
    window.setTimeout(step, 16);
  });

let lightScale = 1;

async function main(): Promise<void> {
  document.title = "nạp";
  const subj = await loadSubject();
  document.title = "đợi shader";
  await scene.whenReadyAsync();
  document.title = "vẽ";
  await frames(num("warm", 20), subj.pose);
  const { head, top, name } = headPoint(subj.root);
  let target = new Vector3(head.x, params.has("ty") ? num("ty", 0.9) : head.y + num("up", -0.04), head.z);
  let span = num("span", 0.62);
  let yawDeg = num("yaw", 32);
  let pitchDeg = num("pitch", 6);
  let headName = name;
  if (subj.enemy) {
    const fr = enemyFrame(subj.enemy);
    target = fr.target;
    span = fr.span;
    headName = fr.headName;
    yawDeg = subj.enemy.framing.yaw;
    pitchDeg = subj.enemy.framing.pitch;
    const k = span / 0.62;
    ink.setFloat("inkWidth", num("ink", 0.0075) * k);
    ink.setFloat("inkPush", num("push", 0.015) * k);
    fire.range = 12 * k;
    lightScale = k;
    const fr2 = subj.enemy.framing;
    if (fr2.key !== undefined && !params.has("key")) fire.intensity = fr2.key;
    if (fr2.amb !== undefined && !params.has("amb")) hemi.intensity = fr2.amb;
  }
  const dist = span / 2 / Math.tan(camera.fov / 2);
  camera.maxZ = Math.max(50, dist * 4);
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const dir = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  camera.position.copyFrom(target.add(dir.scale(dist)));
  camera.setTarget(target);
  const right = Vector3.Cross(Vector3.Up(), dir).normalize().scale(-1);
  const ls = lightScale;
  fire.position.copyFrom(
    target.add(dir.scale(num("fd", 1.1) * ls)).add(right.scale(side * num("fs", 0.8) * ls)).add(new Vector3(0, num("fy", -0.05) * ls, 0)),
  );
  rim.direction = dir.scale(1).add(right.scale(side * 0.8)).add(new Vector3(0, -0.4, 0)).normalize();
  await frames(6, subj.pose);

  const out = document.createElement("canvas");
  out.width = out.height = SIZE;
  const g = out.getContext("2d")!;
  const lx = SIZE * (0.5 + side * 0.18);
  const bg = g.createRadialGradient(lx, SIZE * 0.42, SIZE * 0.04, SIZE * 0.5, SIZE * 0.5, SIZE * 0.72);
  bg.addColorStop(0, "#5a1a1c");
  bg.addColorStop(0.45, "#2a0c12");
  bg.addColorStop(1, "#09070b");
  g.fillStyle = bg;
  if (params.get("bg") !== "0") g.fillRect(0, 0, SIZE, SIZE);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(canvas, 0, 0, SIZE, SIZE);
  if (params.get("toon") === "1") stylize(g, SIZE);
  const url = out.toDataURL("image/webp", num("q", 0.86));
  (document.getElementById("out") as HTMLImageElement).src = url;
  const shot = document.getElementById("shot") as HTMLTextAreaElement;
  shot.textContent = url;
  shot.dataset.info = JSON.stringify({ who, arch: subj.enemy ? arch : undefined, head: headName, headY: +head.y.toFixed(3), top: +top.toFixed(3), bytes: Math.round((url.length - 23) * 0.75) });
  document.title = "xong";
}

function stylize(g: CanvasRenderingContext2D, n: number): void {
  const img = g.getImageData(0, 0, n, n);
  const d = img.data;
  const src = Float32Array.from(d);
  const lum = (i: number): number => 0.299 * src[i]! + 0.587 * src[i + 1]! + 0.114 * src[i + 2]!;
  const kr = num("kr", 3);
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < n && y < n && src[(y * n + x) * 4 + 3]! > 24;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      if (src[i + 3]! <= 24) continue;
      let best = Infinity;
      let br = 0;
      let bg = 0;
      let bb = 0;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        let c = 0;
        let s = 0;
        let s2 = 0;
        let r = 0;
        let gg = 0;
        let b = 0;
        for (let v = 0; v <= kr; v++) {
          for (let u = 0; u <= kr; u++) {
            const px = x + u * sx;
            const py = y + v * sy;
            if (!solid(px, py)) continue;
            const j = (py * n + px) * 4;
            const l = lum(j);
            c++;
            s += l;
            s2 += l * l;
            r += src[j]!;
            gg += src[j + 1]!;
            b += src[j + 2]!;
          }
        }
        if (c === 0) continue;
        const varr = s2 / c - (s / c) ** 2;
        if (varr < best) {
          best = varr;
          br = r / c;
          bg = gg / c;
          bb = b / c;
        }
      }
      d[i] = br;
      d[i + 1] = bg;
      d[i + 2] = bb;
    }
  }
  const mix = num("cel", 0.7);
  const lift = num("lift", 0.06);
  const gain = num("gain", 1.6);
  const hex = (s: string): number[] => [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16));
  const RAMPS = {
    red: ["#3a040c", "#7a0b1e", "#b8142e", "#e8364e", "#ff8a96"].map(hex),
    hair: ["#3a2e1c", "#6e5c3a", "#a8956a", "#d2c294", "#e9dfbc"].map(hex),
    steel: ["#100a0d", "#2a2026", "#4c3e46", "#7c6c74", "#b8a8ae"].map(hex),
  };
  const ramp = (pal: number[][], v: number): number[] => {
    const f = Math.max(0, Math.min(1, v)) * (pal.length - 1);
    const lo = Math.floor(f);
    const hi = Math.min(pal.length - 1, lo + 1);
    const tt = f - lo;
    const tq = tt * (1 - mix) + (tt > 0.5 ? 1 : 0) * mix;
    return pal[lo]!.map((c, k) => c + (pal[hi]![k]! - c) * tq);
  };
  const flat = Float32Array.from(d);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! <= 24) continue;
    const r = d[i]! / 255;
    const gg = d[i + 1]! / 255;
    const b = d[i + 2]! / 255;
    const mx = Math.max(r, gg, b);
    const mn = Math.min(r, gg, b);
    const s = mx > 0 ? (mx - mn) / mx : 0;
    let h = 0;
    if (mx !== mn) {
      if (mx === r) h = (((gg - b) / (mx - mn)) % 6) * 60;
      else if (mx === gg) h = ((b - r) / (mx - mn) + 2) * 60;
      else h = ((r - gg) / (mx - mn) + 4) * 60;
    }
    if (h < 0) h += 360;
    const l = 0.299 * r + 0.587 * gg + 0.114 * b;
    const v = lift + Math.pow(l, 0.8) * gain;
    const pal = s > 0.42 && (h < 22 || h > 330) ? RAMPS.red : s > 0.16 && h >= 30 && h <= 75 && l > 0.25 ? RAMPS.hair : RAMPS.steel;
    const out = ramp(pal, pal === RAMPS.red ? mx * 1.05 : v);
    d[i] = out[0]!;
    d[i + 1] = out[1]!;
    d[i + 2] = out[2]!;
  }
  const edge = num("edge", 26);
  const inkC = [10, 3, 6];
  const L = (x: number, y: number): number => {
    const j = (Math.max(0, Math.min(n - 1, y)) * n + Math.max(0, Math.min(n - 1, x))) * 4;
    return 0.299 * flat[j]! + 0.587 * flat[j + 1]! + 0.114 * flat[j + 2]!;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      if (d[i + 3]! <= 24) continue;
      const gx = L(x + 1, y - 1) + 2 * L(x + 1, y) + L(x + 1, y + 1) - L(x - 1, y - 1) - 2 * L(x - 1, y) - L(x - 1, y + 1);
      const gy = L(x - 1, y + 1) + 2 * L(x, y + 1) + L(x + 1, y + 1) - L(x - 1, y - 1) - 2 * L(x, y - 1) - L(x + 1, y - 1);
      const m = Math.min(1, Math.max(0, (Math.hypot(gx, gy) / 4 - edge) / edge));
      for (let c = 0; c < 3; c++) d[i + c] = d[i + c]! * (1 - m * 0.8) + inkC[c]! * m * 0.8;
    }
  }
  const ow = num("ow", 3);
  const alpha = new Uint8ClampedArray(n * n);
  for (let p = 0; p < n * n; p++) alpha[p] = d[p * 4 + 3]!;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const p = y * n + x;
      if (alpha[p]! > 200) continue;
      let a = 0;
      for (let v = -ow; v <= ow; v++) {
        for (let u = -ow; u <= ow; u++) {
          if (u * u + v * v > ow * ow + 0.5) continue;
          const px = x + u;
          const py = y + v;
          if (px < 0 || py < 0 || px >= n || py >= n) continue;
          a = Math.max(a, alpha[py * n + px]!);
        }
      }
      if (a <= alpha[p]!) continue;
      const i = p * 4;
      const t = alpha[p]! / 255;
      for (let c = 0; c < 3; c++) d[i + c] = d[i + c]! * t + inkC[c]! * (1 - t);
      d[i + 3] = a;
    }
  }
  g.putImageData(img, 0, 0);
}

main().catch((err: unknown) => {
  console.error(err);
  const shot = document.getElementById("shot") as HTMLTextAreaElement;
  shot.dataset.info = JSON.stringify({ error: String(err) });
  document.title = "lỗi";
});
