import { Constants } from "@babylonjs/core/Engines/constants";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

export const AIM_GUIDE = {
  arrowFrom: 0.7,
  arrowLength: 1.9,
  arrowWidth: 0.46,
  turnRate: 22,
  fadeRate: 10,
  lockRate: 12,
  minLength: 0.55,
  idleAlpha: 0.5,
  lockAlpha: 0.78,
  reticlePad: 0.3,
  reticleAlpha: 0.75,
  reticleSpin: 0.6,
  popScale: 0.4,
  popTime: 0.16,
};

const SILVER = Color3.FromHexString("#c9ccd3");
const MOON = Color3.FromHexString("#f4d892");
const RETICLE_RADIUS = 0.8;

export interface AimGuideInput {
  arrow: boolean;
  dirX: number;
  dirZ: number;
  targetId: number;
}

export interface GuideTarget {
  id: number;
  x: number;
  z: number;
  radius: number;
}

export function yawForDir(dx: number, dz: number): number {
  return Math.atan2(-dz, dx);
}

export function turnAngle(current: number, target: number, k: number): number {
  let d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return current + d * k;
}

export function arrowLengthFor(px: number, pz: number, target: GuideTarget | null): number {
  const g = AIM_GUIDE;
  if (!target) return g.arrowLength;
  const gap = Math.hypot(target.x - px, target.z - pz) - target.radius - g.reticlePad - g.arrowFrom;
  return Math.max(g.minLength, Math.min(g.arrowLength, gap));
}

export function slashDir(px: number, pz: number, input: AimGuideInput, target: GuideTarget | null, out: { x: number; z: number }): void {
  if (target) {
    const dx = target.x - px;
    const dz = target.z - pz;
    const len = Math.hypot(dx, dz);
    if (len > 0.05) {
      out.x = dx / len;
      out.z = dz / len;
      return;
    }
  }
  const len = Math.hypot(input.dirX, input.dirZ);
  if (len > 1e-6) {
    out.x = input.dirX / len;
    out.z = input.dirZ / len;
  }
}

function drawArrow(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.clearRect(0, 0, w, h);
  const mid = h / 2;
  const tipX = w * 0.96;
  const headX = w * 0.8;
  const spread = h * 0.3;
  const shaft = g.createLinearGradient(0, 0, headX, 0);
  shaft.addColorStop(0, "rgba(255,255,255,0)");
  shaft.addColorStop(0.45, "rgba(255,255,255,0.75)");
  shaft.addColorStop(1, "rgba(255,255,255,1)");
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const [lw, a] of [[h * 0.24, 0.24], [h * 0.1, 1]] as const) {
    g.globalAlpha = a;
    g.strokeStyle = shaft;
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(w * 0.03, mid);
    g.lineTo(tipX - h * 0.04, mid);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,1)";
    g.lineWidth = lw * 1.25;
    g.beginPath();
    g.moveTo(headX, mid - spread);
    g.lineTo(tipX, mid);
    g.lineTo(headX, mid + spread);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function drawReticle(g: CanvasRenderingContext2D, s: number): void {
  g.clearRect(0, 0, s, s);
  const c = s / 2;
  const r = s * 0.4;
  g.lineCap = "round";
  for (const [lw, a] of [[s * 0.09, 0.2], [s * 0.032, 1]] as const) {
    g.globalAlpha = a;
    g.strokeStyle = "rgba(255,255,255,1)";
    g.lineWidth = lw;
    for (let i = 0; i < 4; i++) {
      const mid = (i * Math.PI) / 2 + Math.PI / 4;
      g.beginPath();
      g.arc(c, c, r, mid - 0.36, mid + 0.36);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  g.fillStyle = "rgba(255,255,255,1)";
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const tip = s * 0.31;
    const base = s * 0.4;
    const half = 0.1;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * tip, c + Math.sin(a) * tip);
    g.lineTo(c + Math.cos(a + half) * base, c + Math.sin(a + half) * base);
    g.lineTo(c + Math.cos(a - half) * base, c + Math.sin(a - half) * base);
    g.closePath();
    g.fill();
  }
}

function decal(scene: Scene, name: string, tex: DynamicTexture, alphaMode: number): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.disableLighting = true;
  m.diffuseColor = Color3.Black();
  m.specularColor = Color3.Black();
  m.emissiveColor = SILVER.clone();
  m.opacityTexture = tex;
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  m.alphaMode = alphaMode;
  m.zOffset = -2;
  m.fogEnabled = false;
  m.alpha = 0;
  return m;
}

export class AimGuide {
  private readonly arrowRoot: TransformNode;
  private readonly arrow: Mesh;
  private readonly arrowMat: StandardMaterial;
  private readonly arrowTex: DynamicTexture;
  private readonly reticle: Mesh;
  private readonly reticleMat: StandardMaterial;
  private readonly reticleTex: DynamicTexture;
  private readonly dir = { x: 0, z: 1 };
  private arrowVis = 0;
  private lockBlend = 0;
  private yaw = 0;
  private length: number = AIM_GUIDE.arrowLength;
  private reticleVis = 0;
  private reticleId = -1;
  private pop = 0;
  private spin = 0;

  constructor(scene: Scene) {
    this.arrowTex = new DynamicTexture("aimArrowTex", { width: 512, height: 128 }, scene, true);
    drawArrow(this.arrowTex.getContext() as unknown as CanvasRenderingContext2D, 512, 128);
    this.arrowTex.hasAlpha = true;
    this.arrowTex.update();
    this.arrowMat = decal(scene, "aimArrowMat", this.arrowTex, Constants.ALPHA_COMBINE);

    this.arrowRoot = new TransformNode("aimArrowRoot", scene);
    this.arrowRoot.position.y = 0.03;
    this.arrow = CreateGround("aimArrow", { width: AIM_GUIDE.arrowLength, height: AIM_GUIDE.arrowWidth }, scene);
    this.arrow.material = this.arrowMat;
    this.arrow.parent = this.arrowRoot;
    this.arrow.position.x = AIM_GUIDE.arrowFrom + AIM_GUIDE.arrowLength / 2;
    this.arrow.isPickable = false;
    this.arrow.alphaIndex = 2;
    this.arrowRoot.setEnabled(false);

    this.reticleTex = new DynamicTexture("aimReticleTex", { width: 256, height: 256 }, scene, true);
    drawReticle(this.reticleTex.getContext() as unknown as CanvasRenderingContext2D, 256);
    this.reticleTex.hasAlpha = true;
    this.reticleTex.update();
    this.reticleMat = decal(scene, "aimReticleMat", this.reticleTex, Constants.ALPHA_ADD);
    this.reticleMat.emissiveColor.copyFrom(MOON);
    this.reticle = CreateGround("aimReticle", { width: 2, height: 2 }, scene);
    this.reticle.material = this.reticleMat;
    this.reticle.position.y = 0.035;
    this.reticle.isPickable = false;
    this.reticle.alphaIndex = 3;
    this.reticle.setEnabled(false);
  }

  get arrowVisible(): number {
    return this.arrowVis;
  }

  get arrowYaw(): number {
    return this.yaw;
  }

  get reticleVisible(): number {
    return this.reticleVis;
  }

  get reticleTarget(): number {
    return this.reticleId;
  }

  update(player: { x: number; z: number } | null, input: AimGuideInput, target: GuideTarget | null, dt: number): void {
    const g = AIM_GUIDE;
    const fade = 1 - Math.exp(-g.fadeRate * dt);
    const lockTarget = player ? target : null;

    const wantArrow = player && input.arrow ? 1 : 0;
    const wasHidden = this.arrowVis < 0.01;
    this.arrowVis += (wantArrow - this.arrowVis) * fade;
    if (wantArrow === 0 && this.arrowVis < 0.01) this.arrowVis = 0;
    if (player) {
      slashDir(player.x, player.z, input, lockTarget, this.dir);
      const want = yawForDir(this.dir.x, this.dir.z);
      this.yaw = wasHidden ? want : turnAngle(this.yaw, want, 1 - Math.exp(-g.turnRate * dt));
      const len = arrowLengthFor(player.x, player.z, lockTarget);
      this.length = wasHidden ? len : this.length + (len - this.length) * (1 - Math.exp(-g.turnRate * dt));
      this.arrow.scaling.x = this.length / g.arrowLength;
      this.arrow.position.x = g.arrowFrom + this.length / 2;
      this.arrowRoot.position.x = player.x;
      this.arrowRoot.position.z = player.z;
      this.arrowRoot.rotation.y = this.yaw;
    }
    this.lockBlend += ((lockTarget ? 1 : 0) - this.lockBlend) * (1 - Math.exp(-g.lockRate * dt));
    Color3.LerpToRef(SILVER, MOON, this.lockBlend, this.arrowMat.emissiveColor);
    this.arrowMat.alpha = this.arrowVis * (g.idleAlpha + (g.lockAlpha - g.idleAlpha) * this.lockBlend);
    this.arrowRoot.setEnabled(this.arrowVis > 0);

    if (lockTarget) {
      if (lockTarget.id !== this.reticleId || this.reticleVis < 0.01) this.pop = 1;
      this.reticleId = lockTarget.id;
      this.reticle.position.x = lockTarget.x;
      this.reticle.position.z = lockTarget.z;
      this.reticleVis += (1 - this.reticleVis) * fade;
      const base = (lockTarget.radius + g.reticlePad) / RETICLE_RADIUS;
      const s = base * (1 + g.popScale * this.pop * this.pop);
      this.reticle.scaling.set(s, 1, s);
    } else {
      this.reticleVis += (0 - this.reticleVis) * fade;
      if (this.reticleVis < 0.01) {
        this.reticleVis = 0;
        this.reticleId = -1;
      }
    }
    this.pop = Math.max(0, this.pop - dt / g.popTime);
    this.spin += dt * g.reticleSpin;
    this.reticle.rotation.y = this.spin;
    this.reticleMat.alpha = this.reticleVis * g.reticleAlpha;
    this.reticle.setEnabled(this.reticleVis > 0);
  }

  hide(): void {
    this.arrowVis = 0;
    this.reticleVis = 0;
    this.reticleId = -1;
    this.arrowRoot.setEnabled(false);
    this.reticle.setEnabled(false);
  }

  dispose(): void {
    this.arrow.dispose();
    this.arrowRoot.dispose();
    this.reticle.dispose();
    this.arrowMat.dispose();
    this.reticleMat.dispose();
    this.arrowTex.dispose();
    this.reticleTex.dispose();
  }
}
