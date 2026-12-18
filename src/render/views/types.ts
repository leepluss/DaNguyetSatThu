import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Entity } from "../../sim/core/entity";
import type { HitImpulse } from "./hitReact";

export interface EntityView {
  readonly root: TransformNode;
  update(e: Entity, alpha: number, dt: number): void;
  flash(): void;
  impact(imp: HitImpulse): void;
  beginCorpse(killer?: HitImpulse, arenaHalf?: number): void;
  updateCorpse(dt: number): boolean;
  dispose(): void;
}

export const CORPSE_SECONDS = 0.85;

export const FLASH_SECONDS = 0.08;
