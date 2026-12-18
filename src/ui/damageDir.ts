import type { PresentationContext } from "../game/context";
import type { Entity, EntityId, PlayerEntity } from "../sim/core/entity";
import type { SimEventOf } from "../sim/core/events";
import { boxSize, forgetBox, type BoxSize } from "../render/boxSize";

const EDGE_MARGIN = 34;
const ONSCREEN_PAD = 24;
const HIT_ARROW_SEC = 1.1;
const INCOMING_ETA_SEC = 0.9;
const INCOMING_MISS = 0.6;
const MAX_ARROWS = 6;
const SIDE_FLASHES = 3;

interface Arrow {
  el: HTMLDivElement;
  key: string;
  left: number;
  seen: boolean;
}

export function edgePoint(cx: number, cy: number, ux: number, uy: number, w: number, h: number, m: number): { x: number; y: number } {
  const x0 = m;
  const y0 = m;
  const x1 = Math.max(m, w - m);
  const y1 = Math.max(m, h - m);
  const px = Math.min(x1, Math.max(x0, cx));
  const py = Math.min(y1, Math.max(y0, cy));
  let t = Infinity;
  if (ux > 1e-6) t = Math.min(t, (x1 - px) / ux);
  else if (ux < -1e-6) t = Math.min(t, (x0 - px) / ux);
  if (uy > 1e-6) t = Math.min(t, (y1 - py) / uy);
  else if (uy < -1e-6) t = Math.min(t, (y0 - py) / uy);
  if (!Number.isFinite(t)) t = 0;
  return { x: px + ux * t, y: py + uy * t };
}

export function incomingEta(
  px: number, pz: number, pr: number,
  bx: number, bz: number, vx: number, vz: number, br: number,
  miss: number, etaSec: number,
): number {
  const sp2 = vx * vx + vz * vz;
  if (sp2 < 1) return -1;
  const dx = px - bx;
  const dz = pz - bz;
  const along = (dx * vx + dz * vz) / Math.sqrt(sp2);
  if (along <= 0) return -1;
  const d2 = dx * dx + dz * dz;
  const side = Math.sqrt(Math.max(0, d2 - along * along));
  if (side > pr + br + miss) return -1;
  const eta = (along - pr - br) / Math.sqrt(sp2);
  return eta <= etaSec ? Math.max(0, eta) : -1;
}

export class DamageDirection {
  private readonly ctx: PresentationContext;
  private readonly root: HTMLDivElement;
  private readonly arrows: Arrow[] = [];
  private readonly sides: HTMLDivElement[] = [];
  private sideNext = 0;
  private readonly off: () => void;
  private readonly a = { x: 0, y: 0 };
  private readonly b = { x: 0, y: 0 };

  constructor(ctx: PresentationContext, parent: HTMLElement) {
    this.ctx = ctx;
    this.root = document.createElement("div");
    this.root.className = "nst-dmgdir";
    for (let i = 0; i < SIDE_FLASHES; i++) {
      const s = document.createElement("div");
      s.className = "nst-dmgside";
      this.root.appendChild(s);
      this.sides.push(s);
    }
    parent.prepend(this.root);
    this.off = ctx.bus.on("hit", (e) => this.onHit(e));
  }

  dispose(): void {
    this.off();
    forgetBox(this.root);
    this.root.remove();
  }

  update(dt: number): void {
    for (const a of this.arrows) a.seen = false;
    const me = this.ctx.app.mode === "run" ? this.ctx.sim.getPlayerEntity(this.ctx.localPlayer) : undefined;
    if (me && me.action !== "dead") this.scanIncoming(me);
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i]!;
      let keep: boolean;
      if (a.left >= 0) {
        a.left -= dt;
        keep = a.left > 0;
        if (keep) a.el.style.opacity = (Math.min(1, a.left / (HIT_ARROW_SEC * 0.6))).toFixed(3);
      } else {
        keep = a.seen;
      }
      if (!keep) {
        a.el.remove();
        this.arrows.splice(i, 1);
      }
    }
  }

  private onHit(e: SimEventOf<"hit">): void {
    if (e.damage <= 0 || e.sourceId === 0) return;
    const me = this.ctx.sim.getPlayerEntity(this.ctx.localPlayer);
    if (!me || e.targetId !== me.id) return;
    const src = this.attackerOf(e.sourceId);
    let wx: number;
    let wz: number;
    if (src) {
      wx = src.x;
      wz = src.z;
    } else if (Math.abs(e.dirX) + Math.abs(e.dirZ) > 1e-3) {
      wx = me.x - e.dirX * 6;
      wz = me.z - e.dirZ * 6;
    } else {
      return;
    }
    const dir = this.screenDir(me, wx, wz);
    if (!dir) return;
    const { w, h } = this.size();
    this.flashSide(dir.cx, dir.cy, dir.ux, dir.uy, w, h, e.weight);
    if (!this.onScreen(wx, wz, w, h)) {
      this.showArrow(`h${src ? src.id : e.sourceId}`, "hit", dir.cx, dir.cy, dir.ux, dir.uy, w, h);
    }
  }

  private attackerOf(id: EntityId): Entity | undefined {
    const s = this.ctx.sim.getEntity(id);
    if (s?.kind === "projectile") return this.ctx.sim.getEntity(s.ownerId) ?? s;
    return s;
  }

  private scanIncoming(me: PlayerEntity): void {
    const { w, h } = this.size();
    for (const e of this.ctx.sim.entities()) {
      if (e.kind !== "projectile" || e.team === me.team) continue;
      const eta = incomingEta(me.x, me.z, me.radius, e.x, e.z, e.vx, e.vz, e.radius, INCOMING_MISS, INCOMING_ETA_SEC);
      if (eta < 0 || this.onScreen(e.x, e.z, w, h)) continue;
      const dir = this.screenDir(me, e.x, e.z);
      if (dir) this.showArrow(`p${e.id}`, "incoming", dir.cx, dir.cy, dir.ux, dir.uy, w, h);
    }
  }

  private size(): BoxSize {
    return boxSize(this.root);
  }

  private screenDir(me: PlayerEntity, wx: number, wz: number): { cx: number; cy: number; ux: number; uy: number } | null {
    const view = this.ctx.view;
    const pos = view.getDisplayPosition(me.id) ?? me;
    if (!view.worldToScreen(pos.x, 1, pos.z, this.a)) return null;
    let dx = wx - pos.x;
    let dz = wz - pos.z;
    const l = Math.hypot(dx, dz);
    if (l < 1e-3) return null;
    dx /= l;
    dz /= l;
    if (!view.worldToScreen(pos.x + dx * 2, 1, pos.z + dz * 2, this.b)) return null;
    const ux = this.b.x - this.a.x;
    const uy = this.b.y - this.a.y;
    const ul = Math.hypot(ux, uy);
    if (ul < 1e-3) return null;
    return { cx: this.a.x, cy: this.a.y, ux: ux / ul, uy: uy / ul };
  }

  private onScreen(wx: number, wz: number, w: number, h: number): boolean {
    if (!this.ctx.view.worldToScreen(wx, 1, wz, this.b)) return false;
    const { x, y } = this.b;
    return x >= ONSCREEN_PAD && x <= w - ONSCREEN_PAD && y >= ONSCREEN_PAD && y <= h - ONSCREEN_PAD;
  }

  private flashSide(cx: number, cy: number, ux: number, uy: number, w: number, h: number, weight: number): void {
    const p = edgePoint(cx, cy, ux, uy, w, h, 0);
    const el = this.sides[this.sideNext]!;
    this.sideNext = (this.sideNext + 1) % this.sides.length;
    el.style.setProperty("--x", `${Math.round(p.x)}px`);
    el.style.setProperty("--y", `${Math.round(p.y)}px`);
    el.getAnimations().forEach((a) => a.cancel());
    const peak = weight >= 2 ? 1 : weight === 1 ? 0.85 : 0.7;
    el.animate([{ opacity: peak }, { opacity: 0 }], { duration: weight >= 2 ? 700 : 520, easing: "ease-out" });
  }

  private showArrow(key: string, kind: "hit" | "incoming", cx: number, cy: number, ux: number, uy: number, w: number, h: number): void {
    let a = this.arrows.find((x) => x.key === key);
    if (!a) {
      if (this.arrows.length >= MAX_ARROWS) {
        const old = this.arrows.shift();
        old?.el.remove();
      }
      const el = document.createElement("div");
      el.className = `nst-dmgarrow ${kind}`;
      this.root.appendChild(el);
      a = { el, key, left: -1, seen: true };
      this.arrows.push(a);
    }
    a.seen = true;
    if (kind === "hit") {
      a.left = HIT_ARROW_SEC;
      a.el.style.opacity = "1";
    }
    const p = edgePoint(cx, cy, ux, uy, w, h, EDGE_MARGIN);
    const deg = (Math.atan2(uy, ux) * 180) / Math.PI;
    a.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${deg.toFixed(1)}deg)`;
  }
}
