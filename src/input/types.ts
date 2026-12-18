import type { InputCommand } from "../sim/core/input";

export interface GroundPoint {
  x: number;
  z: number;
}

export interface InputContext {
  cameraForwardX: number;
  cameraForwardZ: number;
  aimOrigin: GroundPoint | null;
  projectToGround(clientX: number, clientY: number): GroundPoint | null;
}

export interface InputSource {
  readonly name: string;
  contribute(cmd: InputCommand, ctx: InputContext): void;
  endSample?(): void;
  reset?(): void;
  dispose(): void;
}
