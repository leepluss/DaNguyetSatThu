import "./runTrack.css";
import type { RoomKind } from "../data/stages";
import type { RunPhase } from "../sim/run/runState";
import { htmlFlag } from "./htmlFlags";
import { ROOM_MARKS } from "./icons";
import { railProgress, roomNodes } from "./runTrack";

export class RoomMap {
  readonly root: HTMLDivElement;
  private readonly list: HTMLElement;
  private nodes: HTMLElement[] = [];
  private kindsKey = "";
  private stateKey = "";
  private shown = false;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "nst-rmap";
    this.root.innerHTML = `<i class="nst-rmap-rail"><i></i></i><div class="nst-rmap-list"></div>`;
    parent.appendChild(this.root);
    this.list = this.root.querySelector(".nst-rmap-list") as HTMLElement;
  }

  setVisible(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    this.root.classList.toggle("on", on);
    htmlFlag("nst-rmap-on", on);
  }

  set(kinds: readonly RoomKind[], index: number, phase: RunPhase): void {
    const kindsKey = kinds.join(",");
    if (kindsKey !== this.kindsKey) {
      this.kindsKey = kindsKey;
      this.stateKey = "";
      this.list.innerHTML = kinds
        .map((k, i) => {
          const mark = k === "normal" ? "" : `<span class="nst-rmap-mark">${ROOM_MARKS[k] ?? ""}</span>`;
          return `<div class="nst-rmap-node ${k}"><b>${i + 1}</b>${mark}</div>`;
        })
        .join("");
      this.nodes = [...this.list.children] as HTMLElement[];
      this.root.style.setProperty("--n", String(kinds.length));
    }
    const view = roomNodes(kinds, index, phase);
    const stateKey = view.map((v) => (v.now ? (v.done ? "C" : "N") : v.done ? "d" : "-")).join("");
    if (stateKey === this.stateKey) return;
    this.stateKey = stateKey;
    view.forEach((v, i) => {
      const el = this.nodes[i];
      if (!el) return;
      el.classList.toggle("done", v.done);
      el.classList.toggle("now", v.now);
    });
    this.root.style.setProperty("--p", railProgress(kinds.length, index).toFixed(4));
  }

  pulse(): void {
    for (const n of this.nodes) n.classList.remove("pulse");
    const el = this.list.querySelector(".nst-rmap-node.now") as HTMLElement | null;
    if (!el) return;
    void el.offsetWidth;
    el.classList.add("pulse");
  }
}
