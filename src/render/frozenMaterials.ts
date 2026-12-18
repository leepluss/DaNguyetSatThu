import { Material } from "@babylonjs/core/Materials/material";
import type { Scene } from "@babylonjs/core/scene";

export class FrozenMaterialRefresher {
  private readonly scene: Scene;
  private pending: Material[] = [];
  private framesLeft = 0;

  constructor(scene: Scene) {
    this.scene = scene;
  }

  refresh(): void {
    for (const m of this.scene.materials) {
      if (!m.isFrozen) continue;
      m.unfreeze();
      m.markAsDirty(Material.LightDirtyFlag);
      if (!this.pending.includes(m)) this.pending.push(m);
    }
    this.framesLeft = 4;
  }

  tick(): void {
    if (this.framesLeft <= 0 || --this.framesLeft > 0) return;
    for (const m of this.pending) if (this.scene.materials.includes(m)) m.freeze();
    this.pending = [];
  }
}
