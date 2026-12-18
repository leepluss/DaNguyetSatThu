import { type ClipDef, poseAt } from "./clipKeys";
import { type PoseOverride, type PoseResult, type PoseState, evalPose } from "./pose";
import { type Q, type V3, add, dot, flat, len, lerp3, norm, qdot, qneg, scale, sub } from "./poseMath";
import { type Rig, type Side, SIDES } from "./rig";

export const CLIP_FPS = 60;

const SPEED_MIN = 1.5;
const SPEED_FULL = 4;
const EDGE_AHEAD = 4;
const EDGE_BACK = 3;
const EDGE_RAMP = 0.08;

export interface ClipFrame {
  t: number;
  local: Q[];
  hipsPos: V3;
  res: PoseResult;
}

export interface ClipDiag {
  name: string;
  maxWristBend: number;
  maxWristTwist: number;
  maxWristTwistAt: number;
  ankleMin: number;
  tipPeak: { l: [number, number]; r: [number, number] };
  tipSpeed: [number, number, number][];
}

export interface SampledClip {
  frames: ClipFrame[];
  diag: ClipDiag;
}

function chordMid(r: PoseResult, rig: Rig, s: Side): V3 {
  const wrist = r.globalPos[s === "l" ? rig.idx.lHand : rig.idx.rHand]!;
  return lerp3(wrist, r.tip[s], 0.5);
}

export function velocities(pts: V3[], dt: number, loop: boolean): V3[] {
  const n = pts.length;
  return pts.map((_, i) => {
    let a = i - 1;
    let b = i + 1;
    if (loop) {
      if (a < 0) a = n - 2;
      if (b > n - 1) b = 1;
    } else {
      a = Math.max(0, a);
      b = Math.min(n - 1, b);
    }
    const steps = loop ? 2 : b - a;
    return steps > 0 ? scale(sub(pts[b]!, pts[a]!), 1 / (steps * dt)) : [0, 0, 0];
  });
}

export interface EdgeWindow {
  start: number;
  end: number;
}

function edgeGate(t: number, windows: EdgeWindow[] | undefined): number {
  if (!windows || !windows.length) return 1;
  let g = 0;
  for (const w of windows) {
    if (t >= w.start && t <= w.end) return 1;
    if (t < w.start) g = Math.max(g, 1 - (w.start - t) / EDGE_RAMP);
    else g = Math.max(g, 1 - (t - w.end) / EDGE_RAMP);
  }
  return Math.max(0, g);
}

export function sampleClip(rig: Rig, clip: ClipDef, overrideAt?: (u: number) => PoseOverride, windows?: EdgeWindow[]): SampledClip {
  const n = Math.max(1, Math.round(clip.duration * CLIP_FPS));
  const dt = clip.duration / n;
  const run = (edges?: Partial<Record<Side, V3>>[]): ClipFrame[] => {
    const state: PoseState = { phi: {}, psi: {} };
    const out: ClipFrame[] = [];
    for (let f = 0; f <= n; f++) {
      const t = f * dt;
      const tt = clip.loop && f === n ? 0 : t;
      if (edges) state.edgeWorld = edges[f]!;
      const res = evalPose(rig, poseAt(clip, tt), overrideAt ? overrideAt(tt / clip.duration) : undefined, state);
      out.push({ t, local: res.local, hipsPos: res.hipsPos, res });
    }
    return out;
  };
  let frames = run();
  if (clip.autoEdge) {
    const edges: Partial<Record<Side, V3>>[] = frames.map(() => ({}));
    const m = frames.length;
    for (const s of SIDES) {
      const hand = s === "l" ? rig.idx.lHand : rig.idx.rHand;
      const vel = velocities(frames.map((fr) => chordMid(fr.res, rig, s)), dt, clip.loop);
      const bls = frames.map((fr) => norm(sub(fr.res.tip[s], fr.res.globalPos[hand]!)));
      frames.forEach((fr, i) => {
        const bl = bls[i]!;
        let acc: V3 = [0, 0, 0];
        let peak = 0;
        for (let k = -EDGE_BACK; k <= EDGE_AHEAD; k++) {
          let j = i + k;
          if (clip.loop) j = ((j % (m - 1)) + (m - 1)) % (m - 1);
          else if (j < 0 || j >= m) continue;
          const v = flat(vel[j]!, bl);
          const sp = len(v);
          peak = Math.max(peak, sp);
          acc = add(acc, scale(v, sp * sp));
        }
        const w = Math.min(1, Math.max(0, (peak - SPEED_MIN) / (SPEED_FULL - SPEED_MIN))) * edgeGate(fr.t, windows);
        if (w <= 0 || len(acc) < 1e-6) return;
        const base = flat(fr.res.edge[s], bl);
        edges[i]![s] = norm(add(scale(norm(base), 1 - w), scale(norm(acc), w)));
      });
    }
    frames = run(edges);
  }
  for (let f = 1; f < frames.length; f++) {
    const prev = frames[f - 1]!.local;
    frames[f]!.local = frames[f]!.local.map((q, i) => (qdot(prev[i]!, q) < 0 ? qneg(q) : q));
  }
  return { frames, diag: diagnose(rig, clip, frames) };
}

function diagnose(rig: Rig, clip: ClipDef, frames: ClipFrame[]): ClipDiag {
  const d: ClipDiag = {
    name: clip.name,
    maxWristBend: 0,
    maxWristTwist: 0,
    maxWristTwistAt: 0,
    ankleMin: 9,
    tipPeak: { l: [0, 0], r: [0, 0] },
    tipSpeed: [],
  };
  let prev: PoseResult | null = null;
  for (const { t, res } of frames) {
    d.maxWristBend = Math.max(d.maxWristBend, res.wristBend.l, res.wristBend.r);
    const tw = Math.max(Math.abs(res.wristTwist.l), Math.abs(res.wristTwist.r));
    if (tw > d.maxWristTwist) {
      d.maxWristTwist = tw;
      d.maxWristTwistAt = t;
    }
    const ank = Math.min(dot(res.globalPos[rig.idx.lFoot]!, rig.up), dot(res.globalPos[rig.idx.rFoot]!, rig.up)) - rig.footBase.l[1];
    d.ankleMin = Math.min(d.ankleMin, ank);
    if (prev) {
      const vl = len(sub(res.tip.l, prev.tip.l)) * CLIP_FPS;
      const vr = len(sub(res.tip.r, prev.tip.r)) * CLIP_FPS;
      d.tipSpeed.push([t, vl, vr]);
      if (vl > d.tipPeak.l[0]) d.tipPeak.l = [vl, t];
      if (vr > d.tipPeak.r[0]) d.tipPeak.r = [vr, t];
    }
    prev = res;
  }
  return d;
}

export interface EdgeCheck {
  samples: number;
  good: number;
  meanAngle: number;
}

export function checkEdges(
  rig: Rig,
  sc: SampledClip,
  loop: boolean,
  windows: { start: number; end: number; blades: Side[] }[],
  maxAngle = 35,
  minSpeed = 2,
): EdgeCheck {
  const dt = sc.frames.length > 1 ? sc.frames[1]!.t - sc.frames[0]!.t : 1;
  let samples = 0;
  let good = 0;
  let sum = 0;
  for (const s of SIDES) {
    const vel = velocities(sc.frames.map((f) => f.res.mid[s]), dt, loop);
    sc.frames.forEach((f, i) => {
      if (!windows.some((w) => w.blades.includes(s) && f.t >= w.start - 1e-9 && f.t <= w.end + 1e-9)) return;
      const bl = norm(sub(f.res.tip[s], f.res.globalPos[s === "l" ? rig.idx.lHand : rig.idx.rHand]!));
      const v = flat(vel[i]!, bl);
      if (len(v) < minSpeed) return;
      const e = norm(flat(f.res.edge[s], bl));
      const ang = (Math.acos(Math.min(1, Math.max(-1, dot(e, norm(v))))) * 180) / Math.PI;
      samples++;
      sum += ang;
      if (ang < maxAngle) good++;
    });
  }
  return { samples, good, meanAngle: samples ? sum / samples : 0 };
}
