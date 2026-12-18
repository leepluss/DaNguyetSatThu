import { WEAPON_STYLE, pieceGlow } from "../data/gearLook";
import type { PresentationContext } from "../game/context";
import type { Entity, EntityId } from "../sim/core/entity";
import { SIM_DT } from "../sim/core/constants";
import { PALETTES, enemyPalette } from "./palettes";
import type { PaletteName } from "./palettes";
import { RampSystem } from "./rampSprites";
import { RibbonSystem } from "./ribbons";
import { SpriteBatch } from "./sprites";
import { createFxTextures } from "./textures";
import type { FxTextures } from "./textures";

export const CHEST_Y = 0.95;
export const GROUND_Y = 0.03;

export type Behavior = (dt: number) => boolean;

export class FxCore {
  readonly ctx: PresentationContext;
  readonly textures: FxTextures;
  readonly ribbons: RibbonSystem;
  readonly glow: SpriteBatch;
  readonly dust: SpriteBatch;
  readonly ramp: RampSystem;
  private behaviors: Behavior[] = [];
  private spare: Behavior[] = [];
  hitsThisFrame = 0;
  private lastTick = -1;
  private sinceTick = 0;

  constructor(ctx: PresentationContext) {
    this.ctx = ctx;
    const scene = ctx.view.scene;
    this.textures = createFxTextures(scene);
    this.ribbons = new RibbonSystem(scene, this.textures);
    this.glow = new SpriteBatch(scene, this.textures, "fxGlow", 900, false);
    this.dust = new SpriteBatch(scene, this.textures, "fxDust", 320, true);
    this.ramp = new RampSystem(scene);
    this.warm();
  }

  private warm(): void {
    this.glow.warm();
    this.dust.warm();
    this.ribbons.warm();
    this.ramp.warm();
  }

  add(b: Behavior): void {
    this.behaviors.push(b);
  }

  update(dt: number): void {
    const tick = this.ctx.sim.tick;
    if (tick !== this.lastTick) {
      this.lastTick = tick;
      this.sinceTick = 0;
    } else {
      this.sinceTick += dt;
    }
    const list = this.behaviors;
    const next = this.spare;
    next.length = 0;
    for (const b of list) if (b(dt)) next.push(b);
    this.spare = list;
    this.behaviors = next;
    this.glow.update(dt);
    this.dust.update(dt);
    this.ramp.update(dt);
    this.hitsThisFrame = 0;
  }

  get alpha(): number {
    return Math.min(1, this.sinceTick / SIM_DT);
  }

  entity(id: EntityId): Entity | undefined {
    return this.ctx.sim.getEntity(id);
  }

  posOf(id: EntityId, out: { x: number; z: number }): boolean {
    const p = this.ctx.view.getDisplayPosition(id);
    if (p) {
      out.x = p.x;
      out.z = p.z;
      return true;
    }
    const e = this.entity(id);
    if (!e) return false;
    const a = this.alpha;
    out.x = e.prevX + (e.x - e.prevX) * a;
    out.z = e.prevZ + (e.z - e.prevZ) * a;
    return true;
  }

  facingOf(e: Entity, out: { x: number; z: number }): void {
    const a = this.alpha;
    const x = e.prevFx + (e.fx - e.prevFx) * a;
    const z = e.prevFz + (e.fz - e.prevFz) * a;
    const l = Math.hypot(x, z) || 1;
    out.x = x / l;
    out.z = z / l;
  }

  towardCamera(x: number, y: number, z: number, dist: number): { x: number; y: number; z: number } {
    const out = this.nudged;
    out.x = x;
    out.y = y;
    out.z = z;
    const cam = this.ctx.view.scene.activeCamera;
    if (!cam) return out;
    const c = cam.globalPosition;
    const dx = c.x - x, dy = c.y - y, dz = c.z - z;
    const l = Math.hypot(dx, dy, dz);
    if (l < 1e-3) return out;
    const k = Math.min(dist, l * 0.5) / l;
    out.x += dx * k;
    out.y += dy * k;
    out.z += dz * k;
    return out;
  }

  private readonly nudged = { x: 0, y: 0, z: 0 };

  weaponTier(id: EntityId): number {
    const e = this.entity(id);
    return e && e.kind === "player" ? pieceGlow(e.look?.weapon).tier : 0;
  }

  isLocalPlayer(id: EntityId): boolean {
    const e = this.entity(id);
    return !!e && e.kind === "player" && e.playerId === this.ctx.localPlayer;
  }

  paletteOf(id: EntityId): PaletteName {
    const e = this.entity(id);
    if (!e) return "blood";
    if (e.kind === "player") {
      if (e.eclipseTicks > 0) return "bloodMoon";
      const w = e.look?.weapon;
      const pal = w ? WEAPON_STYLE[w.id]?.palette : undefined;
      return pal && pal in PALETTES ? (pal as PaletteName) : "blood";
    }
    if (e.kind === "enemy") return enemyPalette(e.archetype);
    const owner = this.entity(e.ownerId);
    if (owner && owner.kind === "enemy") return enemyPalette(owner.archetype);
    return "moon";
  }

  dispose(): void {
    this.behaviors.length = 0;
    this.spare.length = 0;
    this.ribbons.dispose();
    this.glow.dispose();
    this.dust.dispose();
    this.ramp.dispose();
    this.textures.dispose();
  }
}

export function rand(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function easeOut(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}
