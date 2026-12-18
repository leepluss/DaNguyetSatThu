import "./runTrack.css";
import { CLOCK_SVG, CRESCENT_SVG } from "./icons";
import { htmlFlag } from "./htmlFlags";
import { formatSeconds, formatTicks } from "./runText";
import { pastGoal } from "./runTrack";
import { SIM_HZ } from "../sim/core/constants";

export class RunClock {
  readonly root: HTMLDivElement;
  private readonly time: HTMLElement;
  private readonly goal: HTMLElement;
  private readonly goalText: HTMLElement;
  private shown = false;
  private sec = -1;
  private goalSec = -1;
  private late = false;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "nst-clock";
    this.root.innerHTML =
      `<span class="nst-clock-ic">${CLOCK_SVG}</span><b class="nst-clock-t">00:00</b>` +
      `<span class="nst-clock-goal">${CRESCENT_SVG}<i></i></span>`;
    parent.appendChild(this.root);
    this.time = this.root.querySelector(".nst-clock-t") as HTMLElement;
    this.goal = this.root.querySelector(".nst-clock-goal") as HTMLElement;
    this.goalText = this.goal.querySelector("i") as HTMLElement;
  }

  setVisible(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    this.root.classList.toggle("on", on);
    htmlFlag("nst-clock-on", on);
  }

  set(ticks: number, goalSec: number): void {
    const sec = Math.floor(Math.max(0, ticks) / SIM_HZ);
    if (sec !== this.sec) {
      this.sec = sec;
      this.time.textContent = formatTicks(ticks);
    }
    if (goalSec !== this.goalSec) {
      this.goalSec = goalSec;
      this.goal.style.display = goalSec > 0 ? "" : "none";
      this.goalText.textContent = goalSec > 0 ? formatSeconds(goalSec) : "";
    }
    const late = pastGoal(ticks, goalSec);
    if (late !== this.late) {
      this.late = late;
      this.root.classList.toggle("late", late);
    }
  }
}
