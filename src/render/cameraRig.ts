import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { CAMERA_MOTION, type CameraMotionScale } from "./cameraMotion";
import { Spring2 } from "./spring";

export interface CameraRigOptions {
  pitchDeg: number;
  yaw: number;
  distance: number;
  fov: number;
  followSharpness: number;
}

export const DEFAULT_CAMERA_RIG: CameraRigOptions = {
  pitchDeg: 52,
  yaw: -Math.PI / 2,
  distance: 20,
  fov: 0.75,
  followSharpness: 8,
};

export const SHAKE = {
  decay: 1.6,
  maxOffset: 0.42,
  maxAngle: 0.022,
  frequency: 22,
};

export const CAMERA_FEEL = {
  leadSharpness: 3,
  kickOmega: 18,
  kickDamping: 0.7,
  kickMaxPeak: 0.45,
};

export interface CampFraming {
  pitchDeg: number;
  yawOffset: number;
  distance: number;
  fov: number;
  lookHeight: number;
  sideOffset: number;
  driftYaw: number;
  driftPitch: number;
  driftRadius: number;
  driftHeight: number;
  driftSpeed: number;
}

export const CAMP_FRAMING: CampFraming = {
  pitchDeg: 9,
  yawOffset: -0.24,
  distance: 5.9,
  fov: 0.62,
  lookHeight: 1.02,
  sideOffset: 0.78,
  driftYaw: 0.028,
  driftPitch: 0.01,
  driftRadius: 0.12,
  driftHeight: 0.03,
  driftSpeed: 0.32,
};

export interface CinematicShot {
  x: number;
  z: number;
  height: number;
  distance: number;
  pitchDeg: number;
  yawOffset: number;
}

function wobble(t: number, seed: number): number {
  return (
    Math.sin(t * 1.0 + seed * 12.9) * 0.5 +
    Math.sin(t * 2.31 + seed * 78.2) * 0.3 +
    Math.sin(t * 4.13 + seed * 37.7) * 0.2
  );
}

export class CameraRig {
  readonly camera: ArcRotateCamera;
  private readonly options: CameraRigOptions;
  private readonly baseBeta: number;
  private readonly focus = new Vector3();
  private trauma = 0;
  private time = 0;
  private framing: CampFraming | null = null;
  private shot: CinematicShot | null = null;
  private shotWeight = 0;
  private shotApplied = false;
  private zoom = 0;
  private zoomApplied = false;
  private readonly lead = { x: 0, z: 0 };
  private readonly leadTarget = { x: 0, z: 0 };
  private readonly kicker = new Spring2(CAMERA_FEEL.kickOmega, CAMERA_FEEL.kickDamping);
  private readonly kickPerSpeed = this.kicker.peakPerSpeed;
  private motion: CameraMotionScale = CAMERA_MOTION.full;
  private zoomInput = 0;
  private readonly leadInput = { x: 0, z: 0 };

  constructor(scene: Scene, options: CameraRigOptions = DEFAULT_CAMERA_RIG) {
    this.options = options;
    this.baseBeta = Math.PI / 2 - (options.pitchDeg * Math.PI) / 180;
    this.camera = new ArcRotateCamera("mainCamera", options.yaw, this.baseBeta, options.distance, Vector3.Zero(), scene);
    this.camera.fov = options.fov;
    this.camera.minZ = 0.5;
    this.camera.maxZ = 200;
  }

  snapTo(x: number, z: number): void {
    this.focus.set(x, 0, z);
    this.lead.x = this.leadTarget.x;
    this.lead.z = this.leadTarget.z;
    this.kicker.reset();
    this.applyShake();
  }

  setFraming(framing: CampFraming | null): void {
    this.framing = framing;
    if (!framing) {
      this.camera.radius = this.options.distance;
      this.camera.fov = this.options.fov;
    }
    this.lead.x = this.lead.z = 0;
    this.leadInput.x = this.leadInput.z = 0;
    this.leadTarget.x = this.leadTarget.z = 0;
    this.kicker.reset();
    this.applyShake();
  }

  setMotion(scale: CameraMotionScale): void {
    this.motion = scale;
    this.leadTarget.x = this.leadInput.x * scale.lead;
    this.leadTarget.z = this.leadInput.z * scale.lead;
    this.zoom = this.zoomInput * scale.zoom;
    if (scale.kick <= 0) this.kicker.reset();
  }

  getMotion(): CameraMotionScale {
    return this.motion;
  }

  setLookAhead(x: number, z: number): void {
    this.leadInput.x = Number.isFinite(x) ? x : 0;
    this.leadInput.z = Number.isFinite(z) ? z : 0;
    this.leadTarget.x = this.leadInput.x * this.motion.lead;
    this.leadTarget.z = this.leadInput.z * this.motion.lead;
  }

  getLookAhead(): { x: number; z: number } {
    return { x: this.lead.x, z: this.lead.z };
  }

  kick(dirX: number, dirZ: number, peak: number): void {
    const len = Math.hypot(dirX, dirZ);
    const scaled = peak * this.motion.kick;
    if (!(len > 1e-6) || !(scaled > 0) || this.framing) return;
    const k = this.kicker;
    const speed = scaled / this.kickPerSpeed;
    k.vx += (dirX / len) * speed;
    k.vz += (dirZ / len) * speed;
    const max = CAMERA_FEEL.kickMaxPeak / this.kickPerSpeed;
    const v = Math.hypot(k.vx, k.vz);
    if (v > max) {
      k.vx *= max / v;
      k.vz *= max / v;
    }
  }

  getKickOffset(): { x: number; z: number } {
    return { x: this.kicker.x, z: this.kicker.z };
  }

  setCinematic(shot: CinematicShot | null, weight: number): void {
    this.shot = shot;
    this.shotWeight = shot ? Math.min(1, Math.max(0, weight)) : 0;
  }

  get framingMode(): "combat" | "camp" {
    return this.framing ? "camp" : "combat";
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + Math.max(0, amount));
  }

  getTrauma(): number {
    return this.trauma;
  }

  setZoomPunch(amount: number): void {
    this.zoomInput = Math.max(0, Math.min(0.5, Number.isFinite(amount) ? amount : 0));
    this.zoom = this.zoomInput * this.motion.zoom;
  }

  follow(x: number, z: number, dtSeconds: number): void {
    const dt = Math.max(0, dtSeconds);
    const k = 1 - Math.exp(-this.options.followSharpness * dt);
    this.focus.x += (x - this.focus.x) * k;
    this.focus.z += (z - this.focus.z) * k;
    const kl = 1 - Math.exp(-CAMERA_FEEL.leadSharpness * dt);
    this.lead.x += (this.leadTarget.x - this.lead.x) * kl;
    this.lead.z += (this.leadTarget.z - this.lead.z) * kl;
  }

  update(dtSeconds: number): void {
    const dt = Math.max(0, dtSeconds);
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - SHAKE.decay * dt);
    this.kicker.step(dt);
    this.applyShake();
  }

  private applyShake(): void {
    if (this.framing) {
      this.applyCamp(this.framing);
      return;
    }
    const s = this.trauma * this.trauma * this.motion.shake;
    const cam = this.camera;
    const t = this.time * SHAKE.frequency;
    const w = this.shot ? this.shotWeight : 0;
    const shot = this.shot;
    let baseX = this.focus.x + this.lead.x + this.kicker.x;
    let baseZ = this.focus.z + this.lead.z + this.kicker.z;
    let baseY = 0;
    let baseYaw = this.options.yaw;
    let baseBeta = this.baseBeta;
    if (shot && w > 0) {
      baseX += (shot.x - baseX) * w;
      baseZ += (shot.z - baseZ) * w;
      baseY = shot.height * w;
      baseYaw += shot.yawOffset * w;
      baseBeta += (Math.PI / 2 - (shot.pitchDeg * Math.PI) / 180 - baseBeta) * w;
      cam.radius = this.options.distance + (shot.distance - this.options.distance) * w;
      this.shotApplied = true;
    } else if (this.shotApplied) {
      cam.radius = this.options.distance;
      this.shotApplied = false;
    }
    if (this.zoom > 0) {
      cam.fov = this.options.fov * (1 - this.zoom);
      this.zoomApplied = true;
    } else if (this.zoomApplied) {
      cam.fov = this.options.fov;
      this.zoomApplied = false;
    }
    if (s <= 0) {
      cam.target.set(baseX, baseY, baseZ);
      cam.alpha = baseYaw;
      cam.beta = baseBeta;
      return;
    }
    const ox = wobble(t, 1) * SHAKE.maxOffset * s;
    const oy = wobble(t, 2) * SHAKE.maxOffset * s;
    const yaw = this.options.yaw;
    const rx = Math.sin(yaw);
    const rz = -Math.cos(yaw);
    const fx = -Math.cos(yaw);
    const fz = -Math.sin(yaw);
    cam.target.set(baseX + rx * ox + fx * oy, baseY, baseZ + rz * ox + fz * oy);
    cam.alpha = baseYaw + wobble(t, 3) * SHAKE.maxAngle * s;
    cam.beta = baseBeta + wobble(t, 4) * SHAKE.maxAngle * s;
  }

  private applyCamp(f: CampFraming): void {
    const cam = this.camera;
    const t = this.time * f.driftSpeed;
    const yaw = this.options.yaw + f.yawOffset + wobble(t, 5) * f.driftYaw;
    const rx = -Math.sin(yaw);
    const rz = Math.cos(yaw);
    const y = f.lookHeight + wobble(t * 1.3, 6) * f.driftHeight;
    cam.target.set(this.focus.x + rx * f.sideOffset, y, this.focus.z + rz * f.sideOffset);
    cam.alpha = yaw;
    cam.beta = Math.PI / 2 - (f.pitchDeg * Math.PI) / 180 + wobble(t * 0.8, 7) * f.driftPitch;
    cam.radius = f.distance + wobble(t * 0.7, 8) * f.driftRadius;
    cam.fov = f.fov;
  }

  forwardXZ(): { x: number; z: number } {
    const a = this.options.yaw;
    return { x: -Math.cos(a), z: -Math.sin(a) };
  }
}
