import type { GearView, SimView } from "../game/context";
import type { EnemyEntity, Entity, EntityId, PlayerEntity } from "../sim/core/entity";
import type { SimEventBus } from "../sim/core/events";
import type { EnemyAssets } from "./enemies/enemyAssets";
import type { HeroTemplate } from "./hero/heroAsset";
import type { Markers } from "./markers";
import type { OutlineManager } from "./outline/outline";
import type { PlaceholderKit } from "./placeholders";
import type { ShadowManager } from "./shadows";
import { EnemyModelView } from "./views/enemyModelView";
import { EnemyPlaceholderView } from "./views/enemyPlaceholderView";
import { HeroView } from "./views/heroView";
import { impulseFromHit, type HitImpulse } from "./views/hitReact";
import type { EntityView } from "./views/types";
import type { Scene } from "@babylonjs/core/scene";

export type SimReadView = SimView;

export interface ViewDeps {
  scene: Scene;
  outline: OutlineManager;
  markers: Markers;
  shadows: ShadowManager;
  kit: PlaceholderKit;
  enemies: EnemyAssets;
}

const TELEPORT_DIST = 8;

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

interface Corpse {
  id: EntityId;
  view: EntityView;
}

export class EntityViews {
  private readonly views = new Map<EntityId, EntityView>();
  private readonly corpses: Corpse[] = [];
  private readonly killers = new Map<EntityId, HitImpulse>();
  private readonly centre = { x: 0, z: 0 };
  private readonly sim: SimView;
  private readonly deps: ViewDeps;
  private hero: HeroTemplate | null = null;

  constructor(sim: SimView, deps: ViewDeps) {
    this.sim = sim;
    this.deps = deps;
  }

  attach(bus: SimEventBus): () => void {
    const offs = [
      bus.on("spawn", (e) => {
        const entity = this.sim.getEntity(e.id);
        if (entity) this.ensureView(entity);
      }),
      bus.on("despawn", (e) => {
        const killer = this.killers.get(e.id);
        this.killers.delete(e.id);
        if (e.reason === "killed") this.toCorpse(e.id, killer);
        else this.removeView(e.id);
      }),
      bus.on("hit", (e) => {
        const view = this.views.get(e.targetId);
        if (!view) return;
        view.flash();
        if (view instanceof HeroView) return;
        const centre = e.dirX === 0 && e.dirZ === 0 ? this.centreOf(e.targetId, view) : null;
        const imp = impulseFromHit(e, centre);
        if (!imp) return;
        view.impact(imp);
        if (e.killed) this.killers.set(e.targetId, imp);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }

  setHeroTemplate(t: HeroTemplate): void {
    this.hero = t;
    for (const v of this.views.values()) if (v instanceof HeroView) v.setModel(t);
  }

  playHeroDrop(id: EntityId, onLand?: () => void): void {
    const v = this.views.get(id);
    if (v instanceof HeroView) v.playDrop(onLand);
    else onLand?.();
  }

  cancelHeroDrops(): void {
    for (const v of this.views.values()) if (v instanceof HeroView) v.cancelDrop();
  }

  refreshEnemyModels(): void {
    for (const [id, v] of this.views) {
      if (!(v instanceof EnemyPlaceholderView)) continue;
      const e = this.sim.getEntity(id);
      if (!e || e.kind !== "enemy" || !this.deps.enemies.resolve(e.archetype)) continue;
      const pos = v.root.position.clone();
      const rot = v.root.rotation.y;
      v.dispose();
      const nv = this.createEnemy(e);
      nv.root.position.copyFrom(pos);
      nv.root.rotation.y = rot;
      this.views.set(id, nv);
    }
  }

  get(id: EntityId): EntityView | undefined {
    return this.views.get(id);
  }

  gear(id: EntityId): GearView | null {
    const v = this.views.get(id);
    return v instanceof HeroView ? v.gearView : null;
  }

  isAirborne(id: EntityId): boolean {
    const v = this.views.get(id);
    return v instanceof HeroView && v.airborne;
  }

  displayPosition(id: EntityId): { x: number; z: number } | null {
    const v = this.views.get(id) ?? this.corpses.find((c) => c.id === id)?.view;
    return v ? { x: v.root.position.x, z: v.root.position.z } : null;
  }

  get size(): number {
    return this.views.size;
  }

  get corpseCount(): number {
    return this.corpses.length;
  }

  sync(alpha: number, dt: number): void {
    let heroes = 0;
    for (const v of this.views.values()) if (v instanceof HeroView) heroes++;
    for (const [id, view] of this.views) {
      if (view instanceof HeroView) view.coopRing = heroes > 1;
      const e = this.sim.getEntity(id);
      if (!e) {
        this.removeView(id);
        continue;
      }
      const node = view.root;
      const jump = Math.abs(e.x - e.prevX) + Math.abs(e.z - e.prevZ) > TELEPORT_DIST;
      node.position.x = jump ? e.x : e.prevX + (e.x - e.prevX) * alpha;
      node.position.z = jump ? e.z : e.prevZ + (e.z - e.prevZ) * alpha;
      const a0 = Math.atan2(e.prevFx, e.prevFz);
      const a1 = Math.atan2(e.fx, e.fz);
      node.rotation.y = a0 + wrapAngle(a1 - a0) * alpha;
      view.update(e, alpha, dt);
    }
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i]!;
      if (!c.view.updateCorpse(dt)) {
        c.view.dispose();
        this.corpses.splice(i, 1);
      }
    }
  }

  clearCorpses(): void {
    for (const c of this.corpses) c.view.dispose();
    this.corpses.length = 0;
  }

  snapToSim(): void {
    for (const [id, view] of this.views) {
      const e = this.sim.getEntity(id);
      if (!e) {
        this.removeView(id);
        continue;
      }
      view.root.position.x = e.x;
      view.root.position.z = e.z;
    }
  }

  rebuild(): void {
    this.clear();
    for (const e of this.sim.entities()) this.ensureView(e);
  }

  clear(): void {
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    for (const c of this.corpses) c.view.dispose();
    this.corpses.length = 0;
    this.killers.clear();
  }

  private centreOf(id: EntityId, view: EntityView): { x: number; z: number } {
    const e = this.sim.getEntity(id);
    const c = this.centre;
    c.x = e ? e.x : view.root.position.x;
    c.z = e ? e.z : view.root.position.z;
    return c;
  }

  private ensureView(e: Entity): void {
    if (this.views.has(e.id) || e.kind === "projectile") return;
    const view = e.kind === "player" ? this.createHero(e) : this.createEnemy(e);
    view.root.position.set(e.x, 0, e.z);
    view.root.rotation.y = Math.atan2(e.fx, e.fz);
    this.views.set(e.id, view);
  }

  private createHero(e: PlayerEntity): EntityView {
    return new HeroView(this.deps, e, this.hero);
  }

  private createEnemy(e: EnemyEntity): EntityView {
    const model = this.deps.enemies.resolve(e.archetype);
    if (model) {
      try {
        return new EnemyModelView({ ...this.deps, variants: this.deps.enemies.variants }, model.template, e, model.look);
      } catch (err) {
        console.warn(`[render] Lỗi dựng model quái "${e.archetype}", dùng hình tạm.`, err);
      }
    }
    return new EnemyPlaceholderView(this.deps, e);
  }

  private toCorpse(id: EntityId, killer: HitImpulse | undefined): void {
    const view = this.views.get(id);
    if (!view) return;
    this.views.delete(id);
    view.beginCorpse(killer, this.sim.arenaHalfSize);
    this.corpses.push({ id, view });
  }

  private removeView(id: EntityId): void {
    const view = this.views.get(id);
    if (!view) return;
    view.dispose();
    this.views.delete(id);
  }
}
