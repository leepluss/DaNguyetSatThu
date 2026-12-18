import { Constants } from "@babylonjs/core/Engines/constants";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { SIM_HZ } from "../sim/core/constants";
import type { Entity, PlayerEntity } from "../sim/core/entity";
import { enemyInBasicReach, waveReach } from "../sim/player/reach";

export const ECLIPSE_RING = {
  idleAlpha: 0.5,
  engagedAlpha: 0.85,
  innerAlpha: 0.32,
  spin: 0.08,
  innerSpin: -0.18,
  fadeRate: 9,
  blendRate: 8,
  openTime: 0.35,
  openFrom: 0.3,
  endingSec: 1.5,
  endingBlink: 6,
};

const CRIMSON = Color3.FromHexString("#d01c2c");
const EMBER = Color3.FromHexString("#ff7a5c");
const TEX = 1024;
const RIM = 0.94;
const DASHES = 64;
const MOONS = 4;
const MOON_GAP = 0.13;

export function ringScale(reach: number): number {
  return reach / RIM;
}

export function openScale(t: number): number {
  const g = ECLIPSE_RING;
  if (t >= 1) return 1;
  const k = Math.max(0, t);
  const c = 1.70158;
  const x = k - 1;
  const back = 1 + (c + 1) * x * x * x + c * x * x;
  return g.openFrom + (1 - g.openFrom) * back;
}

function moonNear(a: number): boolean {
  const step = (Math.PI * 2) / MOONS;
  const m = ((a % step) + step) % step;
  return m < MOON_GAP || m > step - MOON_GAP;
}

function drawCrescent(g: CanvasRenderingContext2D, x: number, y: number, r: number, facing: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(facing);
  g.beginPath();
  g.arc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5);
  g.arc(r * 0.45, 0, r * 0.82, Math.PI * 1.5, Math.PI * 0.5, true);
  g.closePath();
  g.fill();
  g.restore();
}

function drawOuter(g: CanvasRenderingContext2D, s: number): void {
  const c = s / 2;
  const r = c * RIM;
  g.clearRect(0, 0, s, s);

  const glow = g.createRadialGradient(c, c, r * 0.86, c, c, r * 1.03);
  glow.addColorStop(0, "rgba(255,255,255,0)");
  glow.addColorStop(0.75, "rgba(255,255,255,0.16)");
  glow.addColorStop(0.97, "rgba(255,255,255,0.28)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow;
  g.beginPath();
  g.arc(c, c, r * 1.03, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = "rgba(255,255,255,1)";
  g.lineCap = "round";
  g.lineWidth = s * 0.009;
  const step = (Math.PI * 2) / DASHES;
  for (let i = 0; i < DASHES; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.55;
    if (moonNear(a0) || moonNear(a1)) continue;
    g.beginPath();
    g.arc(c, c, r, a0, a1);
    g.stroke();
  }

  g.fillStyle = "rgba(255,255,255,1)";
  for (let i = 0; i < MOONS; i++) {
    const a = (i * Math.PI * 2) / MOONS;
    drawCrescent(g, c + Math.cos(a) * r, c + Math.sin(a) * r, s * 0.022, a + Math.PI);
    for (const side of [-1, 1]) {
      const b = a + side * MOON_GAP * 0.62;
      g.beginPath();
      g.arc(c + Math.cos(b) * r, c + Math.sin(b) * r, s * 0.0045, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawInner(g: CanvasRenderingContext2D, s: number): void {
  const c = s / 2;
  const r = c * RIM * 0.9;
  g.clearRect(0, 0, s, s);
  g.strokeStyle = "rgba(255,255,255,1)";
  g.lineWidth = s * 0.004;
  g.beginPath();
  g.arc(c, c, r, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = s * 0.007;
  g.lineCap = "round";
  const ticks = 24;
  for (let i = 0; i < ticks; i++) {
    const a = (i * Math.PI * 2) / ticks;
    const long = i % 3 === 0;
    const r0 = r * (long ? 0.955 : 0.975);
    g.beginPath();
    g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    g.stroke();
  }
}

function ringMat(scene: Scene, name: string, tex: DynamicTexture): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.disableLighting = true;
  m.diffuseColor = Color3.Black();
  m.specularColor = Color3.Black();
  m.emissiveColor = CRIMSON.clone();
  m.opacityTexture = tex;
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  m.alphaMode = Constants.ALPHA_COMBINE;
  m.zOffset = -2;
  m.fogEnabled = false;
  m.alpha = 0;
  return m;
}

function ringTex(scene: Scene, name: string, draw: (g: CanvasRenderingContext2D, s: number) => void): DynamicTexture {
  const t = new DynamicTexture(name, { width: TEX, height: TEX }, scene, true);
  draw(t.getContext() as unknown as CanvasRenderingContext2D, TEX);
  t.hasAlpha = true;
  t.update();
  return t;
}

export class EclipseRing {
  readonly reach = waveReach("eclipseWave");
  private readonly outer: Mesh;
  private readonly inner: Mesh;
  private readonly outerMat: StandardMaterial;
  private readonly innerMat: StandardMaterial;
  private readonly outerTex: DynamicTexture;
  private readonly innerTex: DynamicTexture;
  private vis = 0;
  private open = 1;
  private blend = 0;
  private spin = 0;
  private clock = 0;

  constructor(scene: Scene) {
    this.outerTex = ringTex(scene, "eclipseRingTex", drawOuter);
    this.innerTex = ringTex(scene, "eclipseRingInnerTex", drawInner);
    this.outerMat = ringMat(scene, "eclipseRingMat", this.outerTex);
    this.innerMat = ringMat(scene, "eclipseRingInnerMat", this.innerTex);
    this.outer = CreateGround("eclipseRing", { width: 2, height: 2 }, scene);
    this.inner = CreateGround("eclipseRingInner", { width: 2, height: 2 }, scene);
    for (const [m, mat, y, idx] of [
      [this.outer, this.outerMat, 0.027, 1],
      [this.inner, this.innerMat, 0.026, 1],
    ] as const) {
      m.material = mat;
      m.isPickable = false;
      m.alphaIndex = idx;
      m.position.y = y;
      m.setEnabled(false);
    }
  }

  get visible(): number {
    return this.vis;
  }

  get engaged(): number {
    return this.blend;
  }

  update(p: PlayerEntity | null, x: number, z: number, entities: Iterable<Entity>, dt: number): void {
    const g = ECLIPSE_RING;
    const on = !!p && p.action !== "dead" && p.eclipseTicks > 0 && this.reach > 0;
    if (on && this.vis < 0.01) this.open = 0;
    this.vis += ((on ? 1 : 0) - this.vis) * (1 - Math.exp(-g.fadeRate * dt));
    if (!on && this.vis < 0.01) this.vis = 0;
    if (this.vis === 0) {
      this.outer.setEnabled(false);
      this.inner.setEnabled(false);
      return;
    }
    this.open = Math.min(1, this.open + dt / g.openTime);

    let hit = false;
    if (on && p) {
      for (const e of entities) {
        if (e.kind === "enemy" && enemyInBasicReach(p, e, this.reach)) {
          hit = true;
          break;
        }
      }
    }
    this.blend += ((hit ? 1 : 0) - this.blend) * (1 - Math.exp(-g.blendRate * dt));

    this.clock += dt;
    let blink = 1;
    if (p && p.eclipseTicks > 0 && p.eclipseTicks < g.endingSec * SIM_HZ) {
      blink = 0.5 + 0.5 * (0.5 + 0.5 * Math.cos(this.clock * g.endingBlink * Math.PI * 2));
    }
    const a = this.vis * blink;
    Color3.LerpToRef(CRIMSON, EMBER, this.blend * 0.55, this.outerMat.emissiveColor);
    this.innerMat.emissiveColor.copyFrom(this.outerMat.emissiveColor);
    this.outerMat.alpha = a * (g.idleAlpha + (g.engagedAlpha - g.idleAlpha) * this.blend);
    this.innerMat.alpha = a * g.innerAlpha;

    const s = ringScale(this.reach) * openScale(this.open);
    this.spin += dt;
    for (const [m, rate] of [
      [this.outer, g.spin],
      [this.inner, g.innerSpin],
    ] as const) {
      m.position.x = x;
      m.position.z = z;
      m.scaling.set(s, 1, s);
      m.rotation.y = this.spin * rate;
      m.setEnabled(true);
    }
  }

  hide(): void {
    this.vis = 0;
    this.outer.setEnabled(false);
    this.inner.setEnabled(false);
  }

  dispose(): void {
    this.outer.dispose();
    this.inner.dispose();
    this.outerMat.dispose();
    this.innerMat.dispose();
    this.outerTex.dispose();
    this.innerTex.dispose();
  }
}
