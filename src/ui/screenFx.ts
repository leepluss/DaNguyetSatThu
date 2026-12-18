import { playUiFx } from "../audio/index";
import { moonIn, moonOut, moonStop } from "./bloodMoon";

export function screenTransition(root: HTMLElement, on: boolean, stillClosed: () => boolean): void {
  if (on) {
    moonStop(root);
    root.inert = false;
    root.classList.add("on");
    playUiFx("open", 0.75);
    moonIn(root);
    return;
  }
  playUiFx("close", 0.75);
  if (!root.classList.contains("on")) return;
  root.inert = true;
  moonOut(root, () => {
    root.inert = false;
    if (stillClosed()) root.classList.remove("on");
  });
}
