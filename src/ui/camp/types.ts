import type { PresentationContext } from "../../game/context";

export interface CampScreen {
  open(): void;
  close(): void;
  isOpen(): boolean;
  dispose(): void;
  handleEscape?(): boolean;
}

export interface CampScreenDeps {
  ctx: PresentationContext;
  host: HTMLElement;
  requestClose(): void;
}

export type CampScreenFactory = (deps: CampScreenDeps) => CampScreen;
