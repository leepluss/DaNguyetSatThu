import type { ViewApi } from "../game/context";
import { TRAITS } from "../data/stages";
import { boxSize } from "../render/boxSize";
import { t } from "./i18n";
import { sealHtml, traitGlyph } from "./icons";
import "./depthStrings";
import { escapeHtml, stageName, traitDesc, traitName } from "./runText";

export class StageIntro {
  private readonly root: HTMLDivElement;
  private anim: Animation | null = null;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "nst-intro";
    parent.appendChild(this.root);
    const hold = (on: boolean): void => {
      if (!this.anim || this.anim.playState === "finished") return;
      if (on) this.anim.pause();
      else this.anim.play();
    };
    this.root.addEventListener("pointerenter", () => hold(true));
    this.root.addEventListener("pointerleave", () => {
      for (const c of this.root.querySelectorAll(".nst-intro-chip.open")) c.classList.remove("open");
      hold(false);
    });
    this.root.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      const chip = (e.target as HTMLElement).closest(".nst-intro-chip");
      if (!chip) return;
      const was = chip.classList.contains("open");
      for (const c of this.root.querySelectorAll(".nst-intro-chip.open")) c.classList.remove("open");
      chip.classList.toggle("open", !was);
      hold(!was);
    });
  }

  show(stageId: string, traits: readonly string[], durationMs?: number, depth = 0): void {
    const rows = traits.filter((id) => TRAITS[id] !== undefined);
    const chip = (glyph: string, name: string, desc: string, cls = ""): string =>
      `<span class="nst-intro-chip${cls}" tabindex="-1">${sealHtml(glyph)}<span class="nst-intro-chip-name">${escapeHtml(name)}</span><span class="nst-intro-tip" role="tooltip"><b>${escapeHtml(name)}</b>${escapeHtml(desc)}</span></span>`;
    const chips = rows.map((id) => chip(traitGlyph(id), traitName(id), traitDesc(id)));
    if (depth > 0) chips.unshift(chip(traitGlyph("depth"), t("depth.level", { n: depth }), t("depth.introTip", { n: depth }), " depth"));
    this.root.innerHTML =
      `<div class="nst-intro-tab"><small>${escapeHtml(t("run.intro"))}</small><b class="nst-intro-name">${escapeHtml(stageName(stageId))}</b></div>` +
      (chips.length ? `<div class="nst-intro-band"><div class="nst-intro-chips">${chips.join("")}</div></div>` : "");
    const ms = durationMs ?? Math.min(4400, 2800 + 500 * chips.length);
    this.anim?.cancel();
    this.anim = this.root.animate(
      [
        { opacity: 0, transform: "translate(-50%, -8px)" },
        { opacity: 1, transform: "translate(-50%, 0)", offset: 0.1 },
        { opacity: 1, transform: "translate(-50%, 0)", offset: 0.84 },
        { opacity: 0, transform: "translate(-50%, 4px)" },
      ],
      { duration: ms, easing: "ease-out", fill: "forwards" },
    );
    this.anim.onfinish = () => this.root.classList.remove("live");
    this.root.classList.add("live");
  }

  hide(): void {
    this.anim?.cancel();
    this.anim = null;
    this.root.classList.remove("live");
  }
}

export class RoomFade {
  private readonly root: HTMLDivElement;
  private anim: Animation | null = null;

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "nst-roomfade";
    parent.appendChild(this.root);
  }

  play(durationMs = 450): void {
    this.anim?.cancel();
    this.anim = this.root.animate(
      [{ opacity: 1 }, { opacity: 0.92, offset: 0.25 }, { opacity: 0 }],
      { duration: durationMs, easing: "ease-in" },
    );
  }

  cancel(): void {
    this.anim?.cancel();
    this.anim = null;
  }
}

export class DoorArrow {
  private readonly root: HTMLDivElement;
  private readonly glyph: HTMLElement;
  private active = false;
  private x = 0;
  private z = 0;
  private key = "";
  private readonly pt = { x: 0, y: 0 };

  constructor(parent: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "nst-door";
    this.root.innerHTML = `<span class="nst-door-glyph"><svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M14 10 L38 24 L14 38 L20 24Z" fill="currentColor"/></svg></span>`;
    parent.appendChild(this.root);
    this.glyph = this.root.querySelector(".nst-door-glyph") as HTMLElement;
  }

  show(x: number, z: number): void {
    this.x = x;
    this.z = z;
    if (!this.active) {
      this.active = true;
      this.key = "";
      this.root.classList.add("on");
    }
  }

  hide(): void {
    if (!this.active) return;
    this.active = false;
    this.root.classList.remove("on");
  }

  update(view: ViewApi, canvas: HTMLCanvasElement): void {
    if (!this.active) return;
    const { w, h } = boxSize(canvas);
    if (w === 0 || h === 0) return;
    const front = view.worldToScreen(this.x, 0.6, this.z, this.pt);
    const m = 34;
    let px = this.pt.x;
    let py = this.pt.y;
    let angle: number;
    let near = false;
    if (front && px >= m && px <= w - m && py >= m + 20 && py <= h - m) {
      near = true;
      py -= 42;
      angle = 90;
    } else {
      const cx = w / 2;
      const cy = h / 2;
      let dx = px - cx;
      let dy = py - cy;
      if (!front) {
        dx = -dx;
        dy = -dy;
      }
      if (Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) dy = -1;
      const t = Math.min((cx - m) / Math.max(1e-3, Math.abs(dx)), (cy - m) / Math.max(1e-3, Math.abs(dy)));
      px = cx + dx * t;
      py = cy + dy * t;
      angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    }
    const key = `${Math.round(px)},${Math.round(py)},${Math.round(angle / 3)},${near ? 1 : 0}`;
    if (key === this.key) return;
    this.key = key;
    this.root.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
    this.glyph.style.transform = `rotate(${Math.round(angle)}deg)`;
    this.root.classList.toggle("near", near);
  }
}
