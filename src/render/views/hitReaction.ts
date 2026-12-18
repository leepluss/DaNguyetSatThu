import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { Fling, Recoil, RECOIL, reactionScales, toLocal, type HitImpulse } from "./hitReact";

export class HitReaction {
  readonly node: TransformNode;
  private readonly root: TransformNode;
  private readonly recoil = new Recoil();
  private readonly recoilScale: number;
  private readonly flingScale: number;
  private readonly radius: number;
  private readonly local = { x: 0, z: 0 };
  private fling: Fling | null = null;
  private limit = Infinity;
  private atRest = true;

  constructor(name: string, scene: Scene, root: TransformNode, archetype: string, radius: number) {
    this.root = root;
    this.radius = radius;
    const s = reactionScales(archetype);
    this.recoilScale = s.recoil;
    this.flingScale = s.fling;
    this.node = new TransformNode(name, scene);
    this.node.parent = root;
  }

  impact(imp: HitImpulse): void {
    this.recoil.kick(imp, this.recoilScale);
  }

  beginFling(killer: HitImpulse | undefined, arenaHalf: number): number {
    if (!killer || this.flingScale <= 0) return 0;
    this.fling = new Fling(killer, this.flingScale);
    this.limit = Math.max(0, arenaHalf - this.radius);
    return this.fling.airtime;
  }

  update(dt: number): void {
    this.recoil.update(dt);
    const f = this.fling;
    if (f) {
      f.step(dt, this.root.position, this.limit);
      if (!f.moving) this.fling = null;
    }
    this.apply();
  }

  private apply(): void {
    const n = this.node;
    const h = this.fling ? this.fling.height : 0;
    if (!this.recoil.active && h === 0) {
      if (!this.atRest) {
        n.position.setAll(0);
        n.rotation.setAll(0);
        n.scaling.setAll(1);
        this.atRest = true;
      }
      return;
    }
    this.atRest = false;
    const l = this.local;
    toLocal(this.recoil.x, this.recoil.z, this.root.rotation.y, l);
    n.rotation.x = l.z;
    n.rotation.z = -l.x;
    n.position.set(l.x * RECOIL.slidePerRad, h, l.z * RECOIL.slidePerRad);
    const sq = Math.hypot(l.x, l.z) * RECOIL.squashPerRad;
    n.scaling.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  }
}
