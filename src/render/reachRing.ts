import { Constants } from "@babylonjs/core/Engines/constants";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { Entity, PlayerEntity } from "../sim/core/entity";
import { basicAttackReach, enemyInBasicReach } from "../sim/player/reach";

const SILVER = Color3.FromHexString("#c9ccd3");
const CRIMSON = Color3.FromHexString("#b3122a");
const ALPHA_IDLE = 0.26;
const ALPHA_ENGAGED = 0.5;
const BLEND_RATE = 7;

const TEX_SIZE = 512;
const RING_FRAC = 0.94;
const DASHES = 40;

function drawRing(g: CanvasRenderingContext2D, s: number): void {
  const c = s / 2;
  const r = (s / 2) * RING_FRAC;
  g.clearRect(0, 0, s, s);
  const glow = g.createRadialGradient(c, c, r - s * 0.05, c, c, r + s * 0.012);
  glow.addColorStop(0, "rgba(255,255,255,0)");
  glow.addColorStop(0.8, "rgba(255,255,255,0.35)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow;
  g.beginPath();
  g.arc(c, c, r + s * 0.012, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,1)";
  g.lineWidth = s * 0.008;
  g.lineCap = "round";
  const step = (Math.PI * 2) / DASHES;
  for (let i = 0; i < DASHES; i++) {
    g.beginPath();
    g.arc(c, c, r, i * step, i * step + step * 0.55);
    g.stroke();
  }
}

export class ReachRing {
  private readonly mesh: Mesh;
  private readonly mat: StandardMaterial;
  private readonly tex: DynamicTexture;
  private readonly color = new Color3();
  private blend = 0;
  private spin = 0;

  constructor(scene: Scene) {
    this.tex = new DynamicTexture("reachRingTex", { width: TEX_SIZE, height: TEX_SIZE }, scene, true);
    drawRing(this.tex.getContext() as unknown as CanvasRenderingContext2D, TEX_SIZE);
    this.tex.hasAlpha = true;
    this.tex.update();

    const m = new StandardMaterial("reachRingMat", scene);
    m.disableLighting = true;
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.emissiveColor = SILVER.clone();
    m.opacityTexture = this.tex;
    m.alpha = ALPHA_IDLE;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = Constants.ALPHA_COMBINE;
    m.zOffset = -2;
    m.fogEnabled = false;
    this.mat = m;

    this.mesh = CreateGround("reachRing", { width: 2, height: 2 }, scene);
    this.mesh.material = m;
    this.mesh.isPickable = false;
    this.mesh.renderingGroupId = 0;
    this.mesh.alphaIndex = 1;
    this.mesh.position.y = 0.025;
    this.mesh.setEnabled(false);
  }

  update(p: PlayerEntity | null, x: number, z: number, entities: Iterable<Entity>, dt: number): void {
    if (!p || p.action === "dead") {
      this.mesh.setEnabled(false);
      this.blend = 0;
      return;
    }
    const reach = basicAttackReach(p);
    if (reach <= 0) {
      this.mesh.setEnabled(false);
      return;
    }
    let engaged = false;
    for (const e of entities) {
      if (e.kind === "enemy" && enemyInBasicReach(p, e, reach)) {
        engaged = true;
        break;
      }
    }
    const target = engaged ? 1 : 0;
    const k = Math.min(1, dt * BLEND_RATE);
    this.blend += (target - this.blend) * k;
    Color3.LerpToRef(SILVER, CRIMSON, this.blend, this.color);
    this.mat.emissiveColor.copyFrom(this.color);
    this.mat.alpha = ALPHA_IDLE + (ALPHA_ENGAGED - ALPHA_IDLE) * this.blend;

    this.spin += dt * 0.12;
    this.mesh.rotation.y = this.spin;
    this.mesh.position.x = x;
    this.mesh.position.z = z;
    this.mesh.scaling.set(reach / RING_FRAC, 1, reach / RING_FRAC);
    this.mesh.setEnabled(true);
  }

  dispose(): void {
    this.mesh.dispose();
    this.mat.dispose();
    this.tex.dispose();
  }
}
