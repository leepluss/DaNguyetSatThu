import { Button } from "../sim/core/input";
import type { InputCommand } from "../sim/core/input";
import { DOCK_SLOTS, SLOT_BUTTON, acquireSkillDock, releaseSkillDock } from "../ui/skillDock";
import type { DockSlot, SkillDock } from "../ui/skillDock";
import { hudLayout, onHudLayout, stickGeom } from "../ui/hudLayout";
import { isTouchMode, onTouchModeChange } from "../ui/touchMode";
import { HAPTIC, haptic } from "./haptics";
import type { InputContext, InputSource } from "./types";

const DEAD_ZONE = 0.16;
const FOLLOW_RATIO = 1.35;

export class TouchSource implements InputSource {
  readonly name = "touch";
  private readonly uiRoot: HTMLElement;
  private readonly dock: SkillDock;
  private readonly zone: HTMLDivElement;
  private readonly base: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private readonly cleanup: Array<() => void> = [];

  private stickId = -1;
  private originX = 0;
  private originY = 0;
  private axisX = 0;
  private axisY = 0;
  private readonly held = new Map<number, number>();
  private latched = 0;

  constructor(uiRoot: HTMLElement) {
    this.uiRoot = uiRoot;
    this.dock = acquireSkillDock(uiRoot);

    this.zone = document.createElement("div");
    this.zone.className = "nst-stick-zone";
    this.base = document.createElement("div");
    this.base.className = "nst-stick-base";
    this.knob = document.createElement("div");
    this.knob.className = "nst-stick-knob";
    this.zone.append(this.base, this.knob);
    this.dock.root.prepend(this.zone);
    this.placeIdle();

    this.listen(this.zone, "pointerdown", this.onStickDown);
    this.listen(this.zone, "pointermove", this.onStickMove);
    this.listen(this.zone, "pointerup", this.onStickUp);
    this.listen(this.zone, "pointercancel", this.onStickUp);
    this.listen(this.zone, "lostpointercapture", this.onStickUp);

    for (const slot of DOCK_SLOTS) {
      const el = this.dock.seals[slot];
      const down = (e: PointerEvent): void => this.onButtonDown(e, slot);
      const up = (e: PointerEvent): void => this.onButtonUp(e, el);
      this.listen(el, "pointerdown", down);
      this.listen(el, "pointerup", up);
      this.listen(el, "pointercancel", up);
      this.listen(el, "lostpointercapture", up);
    }

    const prevent = (e: Event): void => {
      if (e.cancelable) e.preventDefault();
    };
    this.listen(uiRoot, "contextmenu", prevent);
    this.listen(this.dock.root, "touchstart", prevent, { passive: false });
    this.listen(this.dock.root, "touchmove", prevent, { passive: false });
    this.listen(document, "gesturestart", prevent);
    const preventOnTouch = (e: Event): void => {
      if (isTouchMode()) prevent(e);
    };
    this.listen(document, "dblclick", preventOnTouch);
    this.listen(document, "selectstart", preventOnTouch);
    this.cleanup.push(onTouchModeChange((on) => (on ? this.placeIdle() : this.reset())));
    const onResize = (): void => {
      if (this.stickId < 0) this.placeIdle();
    };
    this.listen(window, "resize", onResize);
    this.cleanup.push(onHudLayout(onResize));
  }

  contribute(cmd: InputCommand, ctx: InputContext): void {
    const right = this.axisX;
    const up = this.axisY;
    if (right !== 0 || up !== 0) {
      const fx = ctx.cameraForwardX;
      const fz = ctx.cameraForwardZ;
      cmd.moveX += right * fz + up * fx;
      cmd.moveZ += -right * fx + up * fz;
    }
    let buttons = this.latched;
    for (const bit of this.held.values()) buttons |= bit;
    cmd.buttons |= buttons;
  }

  endSample(): void {
    this.latched = 0;
  }

  reset(): void {
    for (const el of Object.values(this.dock.seals)) el.classList.remove("down");
    this.held.clear();
    this.latched = 0;
    this.releaseStick();
  }

  dispose(): void {
    for (const off of this.cleanup) off();
    this.cleanup.length = 0;
    this.reset();
    this.zone.remove();
    releaseSkillDock(this.uiRoot, this.dock);
  }

  private readonly onStickDown = (e: PointerEvent): void => {
    if (this.stickId >= 0 || e.button > 0) return;
    e.preventDefault();
    this.stickId = e.pointerId;
    try {
      this.zone.setPointerCapture(e.pointerId);
    } catch {
    }
    const r = this.zone.getBoundingClientRect();
    this.originX = e.clientX - r.left;
    this.originY = e.clientY - r.top;
    this.zone.classList.add("active");
    this.applyStick(e);
  };

  private readonly onStickMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickId) return;
    this.applyStick(e);
  };

  private readonly onStickUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickId) return;
    this.releaseStick();
  };

  private applyStick(e: PointerEvent): void {
    const r = this.zone.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const R = this.radius();
    let dx = px - this.originX;
    let dy = py - this.originY;
    let len = Math.hypot(dx, dy);
    if (len > R * FOLLOW_RATIO) {
      const k = (len - R * FOLLOW_RATIO) / len;
      this.originX += dx * k;
      this.originY += dy * k;
      dx = px - this.originX;
      dy = py - this.originY;
      len = Math.hypot(dx, dy);
    }
    const clamped = Math.min(len, R);
    const nx = len > 1e-6 ? dx / len : 0;
    const ny = len > 1e-6 ? dy / len : 0;
    const t = clamped / R;
    const mag = t <= DEAD_ZONE ? 0 : Math.min(1, (t - DEAD_ZONE) / (1 - DEAD_ZONE));
    this.axisX = nx * mag;
    this.axisY = -ny * mag;
    this.base.style.transform = `translate(${this.originX}px, ${this.originY}px)`;
    this.knob.style.transform = `translate(${this.originX + nx * clamped}px, ${this.originY + ny * clamped}px)`;
  }

  private releaseStick(): void {
    this.stickId = -1;
    this.axisX = 0;
    this.axisY = 0;
    this.zone.classList.remove("active");
    this.placeIdle();
  }

  private geom(): { x: number; y: number; r: number; k: number } {
    const w = this.dock.root.clientWidth || window.innerWidth;
    const h = this.zone.clientHeight || window.innerHeight;
    return stickGeom(w, h, hudLayout());
  }

  private radius(): number {
    return this.geom().r;
  }

  private placeIdle(): void {
    const { x, y, k } = this.geom();
    this.zone.style.setProperty("--stick-k", k.toFixed(3));
    this.originX = x;
    this.originY = y;
    this.base.style.transform = `translate(${x}px, ${y}px)`;
    this.knob.style.transform = `translate(${x}px, ${y}px)`;
  }

  private onButtonDown(e: PointerEvent, hitSlot: DockSlot): void {
    if (this.held.has(e.pointerId)) return;
    e.preventDefault();
    e.stopPropagation();
    const slot = this.dock.nearestSlot(e.clientX, e.clientY) ?? hitSlot;
    const el = this.dock.seals[slot];
    const bit = Button[SLOT_BUTTON[slot]];
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
    }
    this.held.set(e.pointerId, bit);
    this.latched |= bit;
    el.classList.add("down");
    haptic(8, HAPTIC.tap);
  }

  private onButtonUp(e: PointerEvent, el: HTMLElement): void {
    const bit = this.held.get(e.pointerId);
    if (bit === undefined) return;
    this.held.delete(e.pointerId);
    let still = false;
    for (const b of this.held.values()) if (b === bit) still = true;
    if (!still) el.classList.remove("down");
  }

  private listen<E extends Event>(
    target: EventTarget,
    type: string,
    handler: (e: E) => void,
    options?: AddEventListenerOptions,
  ): void {
    const fn = handler as unknown as EventListener;
    target.addEventListener(type, fn, options);
    this.cleanup.push(() => target.removeEventListener(type, fn, options));
  }
}
