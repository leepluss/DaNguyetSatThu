import { getEnemyAttack, getEnemyStats } from "../data/enemies";
import { COMBAT, MOVES } from "../data/moves";
import { shapeHitsCircle, shapeReach } from "../sim/combat/shapes";
import { SIM_HZ, secondsToTicks } from "../sim/core/constants";
import type { EnemyEntity, PlayerEntity } from "../sim/core/entity";
import type { HitShape, SimEventBus } from "../sim/core/events";
import { Button } from "../sim/core/input";
import type { InputCommand, PlayerId } from "../sim/core/input";
import type { World } from "../sim/core/world";
import { waveReach } from "../sim/player/reach";
import { maxDashCharges } from "../sim/player/state";

interface Threat {
  id: number;
  attackId: string;
  shape: HitShape;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  impactTick: number;
  strikeTicks: number;
  trackEnd: number;
  lunge: number;
  hitReach: number;
  attached: boolean;
}

interface Danger {
  shape: HitShape | null;
  x: number;
  z: number;
  fx: number;
  fz: number;
  r: number;
  vx: number;
  vz: number;
  len: number;
  left: number;
  track: boolean;
  trackLeft: number;
  reach: number;
}

interface Profile {
  reach: number;
  ranged: boolean;
  exploder: boolean;
  guardCos: number;
}

const SAFETY = 0.55;
const PROJECTILE_TRIGGER_TICKS = Math.round(0.55 * SIM_HZ);
const PROJECTILE_PATH = 1.2;
const PROJECTILE_NEAR = 4;
const NARROW_ARC_DEG = 100;
const HAZARD_LOOKAHEAD_TICKS = 50;
const MELEE_GAP = 1.3;
const REWARD_DELAY_TICKS = Math.round(1.1 * SIM_HZ);
const DIRS = 16;
const WALL_MARGIN = 2;
const KITE_EDGE = 0.5;
const KITE_BAND = 0.7;
const KITE_RESUME = 0.6;
const DANGER_PAD = 0.4;
const PUNISH_TICKS = 18;
const COOLDOWN_STAY_TICKS = 20;
const COMMIT_CD_TICKS = 60;
const STEER_PROBE = 1.1;
const STEER_STEP = Math.PI / 8;
const ULT_RANGE = 7;
const LOW_HP = 0.45;
const WAVE_REACH = waveReach("eclipseWave");
const DASH_DIST = MOVES.dash.lunge?.distance ?? 5;
const DASH_IFRAME_TICKS = secondsToTicks(MOVES.dash.invuln?.to ?? 0.26);
const ULT_IFRAME_TICKS = secondsToTicks(MOVES.eclipse.invuln?.to ?? 0.5);
const PURSUIT_IFRAME_TICKS = secondsToTicks(MOVES.pursuit.invuln?.to ?? 0.32);
const PURSUIT_RANGE = MOVES.pursuit.params?.["range"] ?? 10;
const CRESCENT_RANGE = (MOVES.crescent.params?.["aimRange"] ?? 10) - 1;

export class AutoPilot {
  private threats: Threat[] = [];
  private readonly dangers: Danger[] = [];
  private readonly foes: EnemyEntity[] = [];
  private readonly profiles = new Map<string, Profile>();
  private readonly dir = { x: 0, z: 0 };
  private lastButtons = 0;
  private targetId = -1;
  private kiting = false;
  private readonly offs: Array<() => void>;

  constructor(bus: SimEventBus) {
    this.offs = [
      bus.on("telegraph", (e) => {
        this.threats.push({
          id: e.id,
          attackId: e.attackId,
          shape: e.shape,
          x: e.x,
          z: e.z,
          dirX: e.dirX,
          dirZ: e.dirZ,
          impactTick: e.tick + e.ticks,
          strikeTicks: -1,
          trackEnd: 0,
          lunge: 0,
          hitReach: 0,
          attached: e.attached,
        });
      }),
      bus.on("roomEnter", () => this.reset()),
      bus.on("runStart", () => this.reset()),
    ];
  }

  reset(): void {
    this.threats.length = 0;
    this.dangers.length = 0;
    this.foes.length = 0;
    this.lastButtons = 0;
    this.targetId = -1;
    this.kiting = false;
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.offs.length = 0;
  }

  command(world: World, pid: PlayerId, out: InputCommand): void {
    out.choice = 0;
    out.moveX = 0;
    out.moveZ = 0;
    out.aimX = 0;
    out.aimZ = 0;
    out.buttons = 0;
    const p = world.getPlayerEntity(pid);
    const s = world.run.state;
    if (p && p.action !== "dead") {
      if (s.phase === "fighting" || s.phase === "idle") this.fight(world, p, out);
      else if (s.phase === "reward") this.pickReward(world, pid, out);
      else if (s.phase === "door") this.moveTo(out, p, s.doorX, s.doorZ);
    }
    this.lastButtons = out.buttons;
  }

  private pickReward(world: World, pid: PlayerId, out: InputCommand): void {
    const s = world.run.state;
    const offer = s.players[pid]?.offer;
    if (!offer || offer.length === 0 || s.phaseTicks < REWARD_DELAY_TICKS) return;
    let best = 0;
    for (let i = 1; i < offer.length; i++) if ((offer[i]?.level ?? 0) > (offer[best]?.level ?? 0)) best = i;
    out.choice = best + 1;
  }

  private moveTo(out: InputCommand, p: PlayerEntity, x: number, z: number): void {
    const dx = x - p.x;
    const dz = z - p.z;
    const l = Math.hypot(dx, dz);
    if (l < 0.2) return;
    out.moveX = dx / l;
    out.moveZ = dz / l;
  }

  private fight(world: World, p: PlayerEntity, out: InputCommand): void {
    this.scan(world, p);
    const target = this.pickTarget(world, p);
    const ranged = target !== undefined && this.rangedMode(p, target);
    if (this.dodge(world, p, out, target, ranged)) return;
    if (!target) {
      this.targetId = -1;
      this.kiting = false;
      if (Math.hypot(p.x, p.z) > 3) this.steer(out, p, -p.x, -p.z);
      return;
    }
    this.targetId = target.id;
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const dist = Math.hypot(dx, dz) || 1e-6;
    const ux = dx / dist;
    const uz = dz / dist;
    const gap = dist - p.radius - target.radius;
    out.aimX = ux;
    out.aimZ = uz;

    const skill = this.chooseSkill(world, p, target, gap, ranged);
    if (skill !== 0) {
      this.press(out, skill);
      return;
    }
    if (ranged) this.kite(world, p, target, dist, ux, uz, out);
    else {
      this.kiting = false;
      this.melee(p, target, gap, ux, uz, out);
    }
  }

  private press(out: InputCommand, bit: number): void {
    if ((this.lastButtons & bit) === 0) out.buttons |= bit;
  }

  private profile(e: EnemyEntity): Profile {
    let prof = this.profiles.get(e.archetype);
    if (prof) return prof;
    const s = getEnemyStats(e.archetype);
    let reach = 0;
    for (const id in s.attacks) {
      const a = s.attacks[id];
      if (!a || a.leap || a.lungeSpeed > 0 || a.blink || a.special || a.projectile) continue;
      let r = a.shape.kind === "rect" ? 0 : shapeReach(a.shape);
      if (a.hazard && a.hazard.at === "self") r = Math.max(r, a.hazard.radius);
      reach = Math.max(reach, r);
    }
    prof = {
      reach: Math.max(reach, s.radius + 0.6),
      ranged: s.ai === "shooter" || s.ai === "caster",
      exploder: s.ai === "exploder",
      guardCos: s.frontGuard ? Math.cos((s.frontGuard.arcDeg * Math.PI) / 360) : 2,
    };
    this.profiles.set(e.archetype, prof);
    return prof;
  }

  private dangerDist(p: PlayerEntity, e: EnemyEntity): number {
    return this.profile(e).reach + p.radius + DANGER_PAD;
  }

  private guarded(e: EnemyEntity, p: PlayerEntity): boolean {
    const cos = this.profile(e).guardCos;
    if (cos > 1 || e.state === "stagger" || (e.maxArmor > 0 && e.armor <= 0)) return false;
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const d = Math.hypot(dx, dz);
    return d > 1e-6 && (e.fx * dx + e.fz * dz) / d >= cos;
  }

  private punishable(e: EnemyEntity): boolean {
    if (e.state === "stagger") return e.stateDuration - e.stateTick >= PUNISH_TICKS;
    if (e.state !== "recover" || (e.chainLeft ?? 0) > 0) return false;
    const atk = e.attackId ? getEnemyAttack(e.archetype, e.attackId) : undefined;
    return atk !== undefined && secondsToTicks(atk.recover) - e.stateTick >= PUNISH_TICKS;
  }

  private rangedMode(p: PlayerEntity, t: EnemyEntity): boolean {
    if (p.eclipseTicks <= 0) return false;
    if (this.guarded(t, p)) return false;
    if (this.crowdAround(t) >= 2) return true;
    if (this.punishable(t)) return false;
    const gap = Math.hypot(t.x - p.x, t.z - p.z) - p.radius - t.radius;
    return !(gap <= MELEE_GAP + 0.4 && (t.state === "chase" || t.state === "idle") && t.attackCd >= COOLDOWN_STAY_TICKS);
  }

  private crowdAround(t: EnemyEntity): number {
    let n = 0;
    for (const f of this.foes) {
      if (f === t || f.state === "stagger") continue;
      if (Math.hypot(f.x - t.x, f.z - t.z) < 2.8) n++;
    }
    return n;
  }

  private countNear(p: PlayerEntity, range: number): number {
    let n = 0;
    for (const e of this.foes) if (Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= range) n++;
    return n;
  }

  private canCommit(world: World, p: PlayerEntity): boolean {
    if (p.dashCharges > 0 || world.cheats.noCooldown) return true;
    for (const f of this.foes) {
      if (f.state === "stagger" || f.state === "recover") continue;
      const near = Math.hypot(f.x - p.x, f.z - p.z) < this.dangerDist(p, f) + 1;
      if (near && (f.state === "windup" || f.state === "strike" || f.attackCd < COMMIT_CD_TICKS)) return false;
    }
    return true;
  }

  private ultReady(world: World, p: PlayerEntity): boolean {
    return p.eclipseTicks === 0 && (p.gauge >= COMBAT.gaugeMax || world.cheats.infiniteGauge);
  }

  private pickTarget(world: World, p: PlayerEntity): EnemyEntity | undefined {
    const bossId = world.run.state.bossId;
    const eclipse = p.eclipseTicks > 0;
    let best: EnemyEntity | undefined;
    let bestScore = Infinity;
    for (const e of this.foes) {
      const prof = this.profile(e);
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      let score = d - e.radius;
      if (e.id === bossId) score -= 4;
      else if (e.maxArmor > 0) score -= 1.5;
      if (prof.ranged && d < 10) score -= 1;
      score -= 2 * (1 - e.hp / Math.max(1, e.maxHp));
      if (this.guarded(e, p)) score += 2.5;
      if (prof.exploder && !eclipse && (e.state === "windup" || e.state === "strike")) score += 6;
      if (eclipse && d <= WAVE_REACH + e.radius - KITE_EDGE) score -= 1;
      if (e.id === this.targetId) score -= 0.75;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private chooseSkill(world: World, p: PlayerEntity, t: EnemyEntity, gap: number, ranged: boolean): number {
    if (p.action === "skill") return 0;
    const big = t.id === world.run.state.bossId || t.maxArmor > 0;
    if (this.ultReady(world, p)) {
      const n = this.countNear(p, ULT_RANGE);
      if ((big && gap < 6) || n >= 3 || (p.hp < p.maxHp * LOW_HP && n >= 1)) return Button.Ultimate;
    }
    if (p.cooldowns[2] <= 0 && (this.countNear(p, 3) >= 3 || (!ranged && big && gap < 1.5)) && this.canCommit(world, p)) return Button.Skill3;
    if (p.cooldowns[1] <= 0 && gap < PURSUIT_RANGE) {
      const prof = this.profile(t);
      const reachOut = ranged ? gap > WAVE_REACH - KITE_EDGE : gap > 3;
      if ((prof.ranged && reachOut) || (!ranged && this.guarded(t, p))) return Button.Skill2;
      if (!ranged && (this.countNear(p, PURSUIT_RANGE) >= 2 || big)) return Button.Skill2;
    }
    if (p.cooldowns[0] <= 0 && gap > 1 && gap < CRESCENT_RANGE && !this.guarded(t, p)) return Button.Skill1;
    return 0;
  }

  private melee(p: PlayerEntity, t: EnemyEntity, gap: number, ux: number, uz: number, out: InputCommand): void {
    if (this.guarded(t, p)) {
      this.flank(p, t, out);
      return;
    }
    if (gap > MELEE_GAP) {
      this.steer(out, p, ux, uz);
      if (gap > 8 && t.maxArmor <= 0 && p.dashCharges >= maxDashCharges(p) && maxDashCharges(p) >= 2) this.press(out, Button.Dash);
      return;
    }
    out.buttons |= Button.Attack;
  }

  private flank(p: PlayerEntity, t: EnemyEntity, out: InputCommand): void {
    let rx = p.x - t.x;
    let rz = p.z - t.z;
    const d = Math.hypot(rx, rz) || 1e-6;
    rx /= d;
    rz /= d;
    let tx = -rz;
    let tz = rx;
    if (tx * -t.fx + tz * -t.fz < 0) {
      tx = -tx;
      tz = -tz;
    }
    const threat = t.state === "windup" || t.state === "strike" || ((t.state === "chase" || t.state === "idle") && t.attackCd < COOLDOWN_STAY_TICKS);
    const ring = threat ? this.dangerDist(p, t) + 0.2 : t.radius + p.radius + 0.9;
    const radial = Math.max(-1, Math.min(1, ring - d));
    this.steer(out, p, tx + rx * radial, tz + rz * radial);
  }

  private kite(world: World, p: PlayerEntity, t: EnemyEntity, dist: number, ux: number, uz: number, out: InputCommand): void {
    const hi = WAVE_REACH + t.radius - KITE_EDGE;
    const lo = Math.min(this.dangerDist(p, t), hi - KITE_BAND);
    const pressed = this.pressed(p, t);
    if (dist < lo || pressed) this.kiting = true;
    else if (dist >= Math.min(hi, lo + KITE_RESUME)) this.kiting = false;
    if (this.kiting) {
      if (this.retreat(world, p, out)) return;
      if (p.dashCharges >= 2 && this.openDash(world, p, out)) return;
      out.buttons |= Button.Attack;
      return;
    }
    if (dist > hi) {
      this.steer(out, p, ux, uz);
      return;
    }
    out.buttons |= Button.Attack;
  }

  private pressed(p: PlayerEntity, t: EnemyEntity): boolean {
    for (const f of this.foes) {
      if (f === t || f.state === "stagger") continue;
      if (Math.hypot(f.x - p.x, f.z - p.z) < this.dangerDist(p, f) - 0.3) return true;
    }
    return false;
  }

  private retreat(world: World, p: PlayerEntity, out: InputCommand): boolean {
    let x = 0;
    let z = 0;
    for (const f of this.foes) {
      const dx = p.x - f.x;
      const dz = p.z - f.z;
      const d = Math.hypot(dx, dz);
      const reach = this.dangerDist(p, f) + 3;
      if (d > reach || d < 1e-6) continue;
      const w = (reach - d) / reach;
      x += (dx / d) * w;
      z += (dz / d) * w;
    }
    const soft = world.arenaHalfSize - WALL_MARGIN - p.radius;
    if (p.x > soft) x -= p.x - soft;
    else if (p.x < -soft) x += -soft - p.x;
    if (p.z > soft) z -= p.z - soft;
    else if (p.z < -soft) z += -soft - p.z;
    const hard = world.arenaHalfSize - p.radius - 0.3;
    const l = Math.hypot(x, z);
    if (l < 1e-3) return false;
    x /= l;
    z /= l;
    if (Math.abs(p.x + x * 1.5) > hard) x = 0;
    if (Math.abs(p.z + z * 1.5) > hard) z = 0;
    if (Math.hypot(x, z) < 0.3) return false;
    return this.steer(out, p, x, z);
  }

  private openDash(world: World, p: PlayerEntity, out: InputCommand): boolean {
    if (!this.pickDir(world, p, DASH_DIST, -p.x, -p.z, p.radius + SAFETY)) return false;
    out.moveX = this.dir.x;
    out.moveZ = this.dir.z;
    this.press(out, Button.Dash);
    return true;
  }

  private steer(out: InputCommand, p: PlayerEntity, x: number, z: number): boolean {
    const l = Math.hypot(x, z);
    if (l < 1e-6) return false;
    const bx = x / l;
    const bz = z / l;
    const r = p.radius + SAFETY;
    for (let i = 0; i <= 8; i++) {
      const a = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * STEER_STEP;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const dx = bx * c - bz * s;
      const dz = bx * s + bz * c;
      if (this.unsafe(p.x + dx * STEER_PROBE, p.z + dz * STEER_PROBE, r, false)) continue;
      out.moveX = dx;
      out.moveZ = dz;
      return true;
    }
    return false;
  }

  private dodge(world: World, p: PlayerEntity, out: InputCommand, target: EnemyEntity | undefined, ranged: boolean): boolean {
    const r = p.radius + SAFETY;
    let soonest = Infinity;
    let worst: Danger | undefined;
    for (const d of this.dangers) {
      if (d.len > 0 && d.left > PROJECTILE_TRIGGER_TICKS) continue;
      if (d.left < soonest && this.covers(d, p.x, p.z, r, true)) {
        soonest = d.left;
        worst = d;
      }
    }
    if (!worst) return false;
    let prefX = 0;
    let prefZ = 0;
    if (target) {
      const k = ranged ? -1 : 1;
      prefX = (target.x - p.x) * k;
      prefZ = (target.z - p.z) * k;
      const l = Math.hypot(prefX, prefZ) || 1;
      prefX /= l;
      prefZ /= l;
    }
    if (p.action === "dash") {
      this.awayFrom(worst, p);
      out.moveX = this.dir.x;
      out.moveZ = this.dir.z;
      return true;
    }
    const speed = p.moveSpeed * (p.action === "none" ? 1 : 0.6);
    const walk = (speed * Math.max(0, soonest - 3)) / SIM_HZ;
    if (walk > 0.3 && this.pickDir(world, p, walk, prefX, prefZ, r)) {
      out.moveX = this.dir.x;
      out.moveZ = this.dir.z;
      return true;
    }
    const canDash = p.dashCharges > 0 || world.cheats.noCooldown;
    if (worst.track && worst.trackLeft < soonest) {
      if (canDash) return false;
      if (!this.steer(out, p, p.x - worst.x, p.z - worst.z)) {
        this.awayFrom(worst, p);
        out.moveX = this.dir.x;
        out.moveZ = this.dir.z;
      }
      return true;
    }
    if (canDash) {
      const late = soonest <= DASH_IFRAME_TICKS - 2;
      if (late || !worst.track) {
        const safe = this.pickDir(world, p, DASH_DIST, prefX, prefZ, r);
        if (safe || late) {
          if (!safe) this.awayFrom(worst, p);
          out.moveX = this.dir.x;
          out.moveZ = this.dir.z;
          this.press(out, Button.Dash);
          return true;
        }
      }
    } else if (soonest <= ULT_IFRAME_TICKS - 2 && this.ultReady(world, p) && p.action !== "skill") {
      this.press(out, Button.Ultimate);
      return true;
    } else if (soonest <= PURSUIT_IFRAME_TICKS && p.cooldowns[1] <= 0 && this.countNear(p, PURSUIT_RANGE) > 0) {
      this.press(out, Button.Skill2);
      return true;
    }
    if (worst.track) return false;
    this.awayFrom(worst, p);
    out.moveX = this.dir.x;
    out.moveZ = this.dir.z;
    return true;
  }

  private pickDir(world: World, p: PlayerEntity, dist: number, prefX: number, prefZ: number, r: number): boolean {
    const lim = world.arenaHalfSize - p.radius - 0.2;
    let best = -Infinity;
    const short = Math.min(dist, 2.5);
    for (let i = 0; i < DIRS; i++) {
      const a = (i / DIRS) * Math.PI * 2;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      let qx = 0;
      let qz = 0;
      let ok = false;
      for (let k = short < dist ? 0 : 1; k < 2; k++) {
        const step = k === 0 ? short : dist;
        qx = Math.max(-lim, Math.min(lim, p.x + dx * step));
        qz = Math.max(-lim, Math.min(lim, p.z + dz * step));
        if (Math.hypot(qx - p.x, qz - p.z) < step * 0.6 || this.unsafe(qx, qz, r, true)) continue;
        ok = true;
        break;
      }
      if (!ok) continue;
      let score = dx * prefX + dz * prefZ;
      for (const f of this.foes) {
        if (Math.hypot(qx - f.x, qz - f.z) < this.dangerDist(p, f)) score -= 1.5;
      }
      if (score > best) {
        best = score;
        this.dir.x = dx;
        this.dir.z = dz;
      }
    }
    return best > -Infinity;
  }

  private awayFrom(d: Danger, p: PlayerEntity): void {
    let x: number;
    let z: number;
    const s = d.shape;
    if (d.len > 0) {
      const side = (p.x - d.x) * -d.vz + (p.z - d.z) * d.vx >= 0 ? 1 : -1;
      x = -d.vz * side;
      z = d.vx * side;
    } else if (s && (s.kind === "rect" || (s.kind === "arc" && s.angleDeg <= NARROW_ARC_DEG))) {
      const side = (p.x - d.x) * -d.fz + (p.z - d.z) * d.fx >= 0 ? 1 : -1;
      x = -d.fz * side;
      z = d.fx * side;
    } else if (s && s.kind === "circle") {
      x = p.x - (d.x + d.fx * s.forward);
      z = p.z - (d.z + d.fz * s.forward);
    } else {
      x = p.x - d.x;
      z = p.z - d.z;
    }
    const l = Math.hypot(x, z);
    if (l < 1e-6) {
      this.dir.x = -p.fx;
      this.dir.z = -p.fz;
      return;
    }
    this.dir.x = x / l;
    this.dir.z = z / l;
  }

  private unsafe(x: number, z: number, r: number, wide: boolean): boolean {
    for (const d of this.dangers) if (this.covers(d, x, z, r, wide)) return true;
    return false;
  }

  private covers(d: Danger, x: number, z: number, r: number, wide: boolean): boolean {
    const rx = x - d.x;
    const rz = z - d.z;
    if (wide && d.track) {
      const rr = d.reach + r;
      return rx * rx + rz * rz <= rr * rr;
    }
    if (d.shape) return shapeHitsCircle(d.shape, d.x, d.z, d.fx, d.fz, x, z, r);
    const rr = d.r + r;
    if (d.len <= 0) return rx * rx + rz * rz <= rr * rr;
    const v2 = d.vx * d.vx + d.vz * d.vz;
    const t = Math.max(0, Math.min(d.len, (rx * d.vx + rz * d.vz) / v2));
    const cx = rx - d.vx * t;
    const cz = rz - d.vz * t;
    return cx * cx + cz * cz <= rr * rr;
  }

  private scan(world: World, p: PlayerEntity): void {
    const foes = this.foes;
    foes.length = 0;
    const ds = this.dangers;
    ds.length = 0;
    const tick = world.tick;

    let w = 0;
    for (const th of this.threats) {
      const src = world.getEntity(th.id);
      const enemy = src && src.kind === "enemy" ? src : undefined;
      if (th.strikeTicks < 0) {
        const atk = enemy && th.attackId ? getEnemyAttack(enemy.archetype, th.attackId) : undefined;
        th.strikeTicks = atk ? Math.max(1, secondsToTicks(atk.strike)) : 1;
        if (atk && th.attached) th.trackEnd = th.impactTick - secondsToTicks(atk.windup) + secondsToTicks(atk.windup * atk.track);
        if (atk && atk.lungeSpeed > 0) {
          th.lunge = atk.lungeSpeed;
          th.hitReach = shapeReach(atk.shape);
        }
      }
      if (th.impactTick + th.strikeTicks <= tick) continue;
      if (th.attached && (!enemy || enemy.hp <= 0)) continue;
      if (enemy && enemy.hp > 0 && enemy.state !== "windup" && enemy.state !== "strike") continue;
      this.threats[w++] = th;
      const att = th.attached && enemy;
      let left = Math.max(0, th.impactTick - tick);
      if (th.lunge > 0 && enemy) {
        const along = (p.x - enemy.x) * enemy.fx + (p.z - enemy.z) * enemy.fz - th.hitReach - p.radius;
        if (along > 0) left += Math.floor((along / th.lunge) * SIM_HZ);
      }
      ds.push({
        shape: th.shape,
        x: att ? enemy.x : th.x,
        z: att ? enemy.z : th.z,
        fx: att ? enemy.fx : th.dirX,
        fz: att ? enemy.fz : th.dirZ,
        r: 0,
        vx: 0,
        vz: 0,
        len: 0,
        left,
        track: att ? tick < th.trackEnd : false,
        trackLeft: att ? Math.max(0, th.trackEnd - tick) : 0,
        reach: shapeReach(th.shape),
      });
    }
    this.threats.length = w;

    for (const h of world.hazards) {
      if (h.hits !== p.team || h.delayTicks > HAZARD_LOOKAHEAD_TICKS) continue;
      ds.push({ shape: null, x: h.x, z: h.z, fx: 0, fz: 0, r: h.radius, vx: 0, vz: 0, len: 0, left: h.delayTicks, track: false, trackLeft: 0, reach: 0 });
    }

    for (const e of world.entities()) {
      if (e.kind === "enemy") {
        if (e.state !== "spawn" && e.hp > 0) foes.push(e);
        continue;
      }
      if (e.kind !== "projectile" || e.team === p.team) continue;
      const v2 = e.vx * e.vx + e.vz * e.vz;
      if (v2 < 1e-6) continue;
      const len = Math.min(PROJECTILE_PATH, e.ttl / SIM_HZ);
      const rx = p.x - e.x;
      const rz = p.z - e.z;
      const t = Math.max(0, Math.min(len, (rx * e.vx + rz * e.vz) / v2));
      const cx = rx - e.vx * t;
      const cz = rz - e.vz * t;
      if (cx * cx + cz * cz > PROJECTILE_NEAR * PROJECTILE_NEAR) continue;
      ds.push({
        shape: null,
        x: e.x,
        z: e.z,
        fx: 0,
        fz: 0,
        r: e.radius + 0.35 - SAFETY,
        vx: e.vx,
        vz: e.vz,
        len,
        left: Math.round(t * SIM_HZ),
        track: false,
        trackLeft: 0,
        reach: 0,
      });
    }
  }
}
