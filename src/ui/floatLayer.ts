import type { PresentationContext } from "../game/context";
import type { EntityId } from "../sim/core/entity";
import type { SimEventOf } from "../sim/core/events";
import { SIM_HZ } from "../sim/core/constants";
import { HAND_FONT } from "./fonts";

const MAX_NUMBERS = 40;
const MERGE_SEC = 0.25;
const LIFE_SEC = 0.9;
const POP_SEC = 0.14;
const HERO_BAR_SHOW_SEC = 2.4;
const HERO_BAR_FADE_SEC = 0.35;
const HERO_LOW_FRAC = 0.3;
const NUMBER_Y = 1.5;

const ENEMY_HEAD_Y: Readonly<Record<string, number>> = {
  swarm: 1.5,
  shooter: 1.8,
  charger: 2.0,
  elite: 2.7,
  dummy: 2.1,
};

const STUN_HEAD_Y: Readonly<Record<string, number>> = {
  boss: 4.4,
  boss3: 4.4,
};

type NumKind = "normal" | "crit" | "hurt";

const NUM_SIZE: Readonly<Record<NumKind, number>> = { normal: 18, hurt: 26, crit: 32 };
const NUM_FONT_PX = 34;
const NUM_FONT = `800 ${NUM_FONT_PX}px ${HAND_FONT}`;

function bySeq(a: { seq: number }, b: { seq: number }): number {
  return a.seq - b.seq;
}

interface FloatNumber {
  active: boolean;
  targetId: EntityId;
  kind: NumKind;
  value: number;
  x: number;
  z: number;
  jitter: number;
  age: number;
  mergedAt: number;
  popAge: number;
  seq: number;
}

interface BarState {
  lag: number;
  seen: number;
}

interface StunState {
  seq: number;
  age: number;
}

const STUN_POP_SEC = 0.18;
const STUN_WARN_SEC = 0.6;
const STUN_STARS = 3;

export class FloatLayer {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly ctx: PresentationContext;
  private readonly pool: FloatNumber[] = [];
  private readonly order: FloatNumber[] = [];
  private readonly bars = new Map<EntityId, BarState>();
  private readonly stuns = new Map<EntityId, StunState>();
  private readonly tmp = { x: 0, y: 0 };
  private readonly resizeObs: ResizeObserver;
  private readonly offHit: () => void;
  private readonly offBreak: () => void;
  private dpr = 1;
  private cssW = 0;
  private cssH = 0;
  private time = 0;
  private seq = 0;
  private frame = 0;
  private dirty = true;
  private heroHp = -1;
  private heroLag = 1;
  private heroShow = 0;
  private fontReady = false;
  private readonly onFonts = (): void => {
    this.fontReady = false;
  };

  constructor(ctx: PresentationContext, parent: HTMLElement) {
    this.ctx = ctx;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "nst-float";
    parent.appendChild(this.canvas);
    const g = this.canvas.getContext("2d");
    if (!g) throw new Error("Không tạo được canvas 2D cho HUD");
    this.g = g;
    for (let i = 0; i < MAX_NUMBERS; i++) {
      this.pool.push({
        active: false, targetId: -1, kind: "normal", value: 0, x: 0, z: 0,
        jitter: 0, age: 0, mergedAt: 0, popAge: 0, seq: 0,
      });
    }
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(this.canvas);
    this.resize();
    this.offHit = ctx.bus.on("hit", (e) => this.onHit(e));
    this.offBreak = ctx.bus.on("armorBreak", (e) => this.onArmorBreak(e.id));
    document.fonts?.addEventListener("loadingdone", this.onFonts);
  }

  dispose(): void {
    this.offHit();
    this.offBreak();
    document.fonts?.removeEventListener("loadingdone", this.onFonts);
    this.resizeObs.disconnect();
    this.canvas.remove();
  }

  addNumber(targetId: EntityId, value: number, kind: NumKind, x: number, z: number): void {
    if (value <= 0) return;
    for (const n of this.pool) {
      if (!n.active || n.targetId !== targetId || (n.kind === "hurt") !== (kind === "hurt")) continue;
      if (this.time - n.mergedAt > MERGE_SEC) continue;
      n.value += value;
      if (kind === "crit") n.kind = "crit";
      n.mergedAt = this.time;
      n.popAge = 0;
      n.age = Math.min(n.age, 0.12);
      return;
    }
    let slot = this.pool.find((n) => !n.active);
    if (!slot) {
      slot = this.pool[0]!;
      for (const n of this.pool) if (n.seq < slot.seq) slot = n;
    }
    slot.active = true;
    slot.targetId = targetId;
    slot.kind = kind;
    slot.value = value;
    slot.x = x;
    slot.z = z;
    slot.jitter = (Math.random() - 0.5) * 34;
    slot.age = 0;
    slot.popAge = 0;
    slot.mergedAt = this.time;
    slot.seq = ++this.seq;
  }

  update(dt: number): void {
    this.time += dt;
    this.frame++;
    const g = this.g;
    if (this.dirty) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.dirty = false;
    }
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const drewBars = this.drawBars(dt);
    const drewHero = this.drawHeroBar(dt);
    const drewNums = this.drawNumbers(dt);
    this.dirty = drewBars || drewHero || drewNums;
  }

  private onHit(e: SimEventOf<"hit">): void {
    if (e.damage <= 0) return;
    const me = this.ctx.sim.getPlayerEntity(this.ctx.localPlayer);
    const target = this.ctx.sim.getEntity(e.targetId);
    const isPlayer = (me !== undefined && e.targetId === me.id) || target?.kind === "player";
    this.addNumber(e.targetId, Math.round(e.damage), isPlayer ? "hurt" : e.crit ? "crit" : "normal", e.x, e.z);
  }

  private onArmorBreak(id: EntityId): void {
    const e = this.ctx.sim.getEntity(id);
    if (e?.kind !== "enemy" || e.state !== "stagger") return;
    this.stuns.set(id, { seq: e.stateSeq, age: 0 });
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = r.width;
    this.cssH = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
    this.dirty = true;
    this.fontReady = false;
  }

  private drawNumbers(dt: number): boolean {
    const g = this.g;
    const p = this.tmp;
    let drew = false;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    const order = this.order;
    order.length = 0;
    for (const n of this.pool) if (n.active) order.push(n);
    order.sort(bySeq);
    const dpr = this.dpr;
    if (order.length > 0 && !this.fontReady) {
      g.font = NUM_FONT;
      this.fontReady = true;
    }
    for (const n of order) {
      n.age += dt;
      n.popAge += dt;
      if (n.age >= LIFE_SEC) {
        n.active = false;
        continue;
      }
      if (!this.ctx.view.worldToScreen(n.x, NUMBER_Y, n.z, p)) continue;
      const t = n.age / LIFE_SEC;
      const pop = n.popAge < POP_SEC ? 1 + 0.7 * (1 - n.popAge / POP_SEC) : 1;
      const rise = 46 * (1 - (1 - t) * (1 - t));
      const alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      const base = NUM_SIZE[n.kind];
      const x = p.x + n.jitter;
      const y = p.y - rise - (n.kind === "crit" ? 10 : 0);
      if (x < -60 || y < -60 || x > this.cssW + 60 || y > this.cssH + 60) continue;
      g.globalAlpha = alpha;
      const k = (pop * base) / NUM_FONT_PX;
      g.setTransform(dpr * k, 0, 0, dpr * k, x * dpr, y * dpr);
      const text = String(n.value);
      g.lineWidth = Math.max(3, base * pop * 0.24) / k;
      g.strokeStyle = "#000";
      g.strokeText(text, 0, 0);
      g.fillStyle = n.kind === "crit" ? "#ff9a2e" : n.kind === "hurt" ? "#ff3b46" : "#e6e2da";
      g.fillText(text, 0, 0);
      drew = true;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    return drew;
  }

  private drawHeroBar(dt: number): boolean {
    const me = this.ctx.sim.getPlayerEntity(this.ctx.localPlayer);
    if (!me || me.hp <= 0) {
      this.heroHp = -1;
      this.heroShow = 0;
      return false;
    }
    const frac = Math.max(0, Math.min(1, me.hp / Math.max(1, me.maxHp)));
    if (this.heroHp >= 0 && me.hp !== this.heroHp) this.heroShow = HERO_BAR_SHOW_SEC;
    if (this.heroHp < 0) this.heroLag = frac;
    this.heroHp = me.hp;
    this.heroLag = this.heroLag > frac ? Math.max(frac, this.heroLag - dt * 0.8) : frac;
    const low = frac <= HERO_LOW_FRAC;
    if (this.heroShow > 0) this.heroShow = Math.max(0, this.heroShow - dt);
    if (!low && this.heroShow <= 0) return false;
    const pos = this.ctx.view.getDisplayPosition(me.id);
    const p = this.tmp;
    if (!pos || !this.ctx.view.worldToScreen(pos.x, 0, pos.z, p)) return false;

    const g = this.g;
    const w = 54;
    const h = 5;
    const x = Math.round(p.x - w / 2);
    const y = Math.round(p.y + 14);
    const fade = low ? 1 : Math.min(1, this.heroShow / HERO_BAR_FADE_SEC);
    const beat = low ? 0.7 + 0.3 * Math.abs(Math.sin(this.time * 5.7)) : 1;
    g.globalAlpha = fade;
    g.fillStyle = "rgba(5,6,10,0.85)";
    g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = "#f2d7c8";
    g.fillRect(x, y, w * this.heroLag, h);
    g.globalAlpha = fade * beat;
    g.fillStyle = low ? "#ff4d5e" : "#e0384a";
    g.fillRect(x, y, w * frac, h);
    g.globalAlpha = 1;
    return true;
  }

  private drawBars(dt: number): boolean {
    const g = this.g;
    const p = this.tmp;
    const view = this.ctx.view;
    let drew = false;
    for (const e of this.ctx.sim.entities()) {
      if (e.kind !== "enemy" || e.hp <= 0) continue;
      const elite = e.archetype === "elite" || e.maxArmor > 0;
      if (!elite && e.hp >= e.maxHp) continue;
      const pos = view.getDisplayPosition(e.id);
      if (!pos) continue;
      if (!view.worldToScreen(pos.x, ENEMY_HEAD_Y[e.archetype] ?? 2, pos.z, p)) continue;
      const frac = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      let st = this.bars.get(e.id);
      if (!st) {
        st = { lag: frac, seen: this.frame };
        this.bars.set(e.id, st);
      }
      st.seen = this.frame;
      st.lag = st.lag > frac ? Math.max(frac, st.lag - dt * 0.9) : frac;

      const w = elite ? 76 : 46;
      const h = elite ? 6 : 5;
      const x = Math.round(p.x - w / 2);
      const y = Math.round(p.y - 10);
      g.fillStyle = "rgba(5,6,10,0.85)";
      g.fillRect(x - 1, y - 1, w + 2, h + 2);
      g.fillStyle = "#f2d7c8";
      g.fillRect(x, y, w * st.lag, h);
      g.fillStyle = elite ? "#e0384a" : "#c41b31";
      g.fillRect(x, y, w * frac, h);
      if (elite && e.maxArmor > 0) {
        const af = Math.max(0, Math.min(1, e.armor / e.maxArmor));
        g.fillStyle = "rgba(5,6,10,0.85)";
        g.fillRect(x - 1, y - 6, w + 2, 5);
        g.fillStyle = af > 0 ? "#c9ccd3" : "#4a4d57";
        g.fillRect(x, y - 5, w * af, 3);
      }
      if (e.markTicks > 0) {
        g.fillStyle = "#ff3b46";
        g.beginPath();
        g.moveTo(x - 8, y + h / 2 - 4);
        g.lineTo(x - 4, y + h / 2);
        g.lineTo(x - 8, y + h / 2 + 4);
        g.lineTo(x - 12, y + h / 2);
        g.closePath();
        g.fill();
      }
      const stun = this.stuns.get(e.id);
      if (stun) {
        if (e.state === "stagger" && e.stateSeq === stun.seq) {
          stun.age += dt;
          const left = (e.stateDuration - e.stateTick) / SIM_HZ;
          const headY = STUN_HEAD_Y[e.archetype];
          const sx = p.x;
          const top = elite && e.maxArmor > 0 ? y - 7 : y - 1;
          let sy = top - (elite ? 15 : 12);
          if (headY !== undefined && view.worldToScreen(pos.x, headY, pos.z, p)) sy = Math.min(sy, p.y);
          this.drawStun(sx, sy, elite ? 1 : 0.8, left, stun.age);
        } else {
          this.stuns.delete(e.id);
        }
      }
      drew = true;
    }
    if (this.frame % 60 === 0) {
      for (const [id, st] of this.bars) if (this.frame - st.seen > 60) this.bars.delete(id);
      for (const [id, st] of this.stuns) {
        const e = this.ctx.sim.getEntity(id);
        if (e?.kind !== "enemy" || e.state !== "stagger" || e.stateSeq !== st.seq) this.stuns.delete(id);
      }
    }
    return drew;
  }

  private drawStun(cx: number, cy: number, scale: number, leftSec: number, age: number): void {
    const g = this.g;
    const pop = age < STUN_POP_SEC ? 1 + 0.6 * (1 - age / STUN_POP_SEC) : 1;
    const s = scale * pop;
    const rx = 21 * s;
    const ry = 6.5 * s;
    const fade = Math.min(1, age / 0.08);
    const warn = leftSec < STUN_WARN_SEC ? 0.35 + 0.65 * Math.abs(Math.cos(this.time * 14)) : 1;
    const alpha = fade * warn;
    const spin = this.time * 4.2;

    this.stunStars(cx, cy, rx, ry, s, spin, alpha, false);
    g.globalAlpha = alpha * 0.9;
    g.lineWidth = 4 * s;
    g.strokeStyle = "rgba(5,6,10,0.75)";
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 1.6 * s;
    g.strokeStyle = "#ffd75e";
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    this.stunStars(cx, cy, rx, ry, s, spin, alpha, true);
    g.globalAlpha = 1;
  }

  private stunStars(cx: number, cy: number, rx: number, ry: number, s: number, spin: number, alpha: number, front: boolean): void {
    for (let i = 0; i < STUN_STARS; i++) {
      const a = spin + (i * Math.PI * 2) / STUN_STARS;
      const depth = Math.sin(a);
      if ((depth >= 0) !== front) continue;
      this.g.globalAlpha = alpha * (0.78 + 0.22 * depth);
      this.star(cx + Math.cos(a) * rx, cy + depth * ry, (6.4 + 1.4 * depth) * s, a * 0.6);
    }
  }

  private star(x: number, y: number, r: number, rot: number): void {
    const g = this.g;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const ang = rot - Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(ang) * rr;
      const py = y + Math.sin(ang) * rr;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = 2.4;
    g.strokeStyle = "#1a1206";
    g.stroke();
    g.fillStyle = "#ffe07a";
    g.fill();
  }
}
