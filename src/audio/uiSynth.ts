export type UiSynthKind = "hover" | "press" | "tab" | "confirm" | "back" | "open" | "close" | "ready" | "ultReady" | "equip" | "forge" | "error";

let noiseCache: { ctx: BaseAudioContext; buf: AudioBuffer } | null = null;

function noise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseCache && noiseCache.ctx === ctx) return noiseCache.buf;
  const len = Math.floor(ctx.sampleRate * 1.2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647;
    d[i] = (seed / 2147483647) * 2 - 1;
  }
  noiseCache = { ctx, buf };
  return buf;
}

interface Voice {
  ctx: BaseAudioContext;
  out: AudioNode;
  t: number;
  nodes: AudioNode[];
}

function env(v: Voice, peak: number, at: number, attack: number, decay: number, rise: "exp" | "lin" = "exp"): GainNode {
  const g = v.ctx.createGain();
  const s = v.t + at;
  const p = Math.max(0.0002, peak);
  g.gain.setValueAtTime(0.0001, s);
  if (rise === "exp") g.gain.exponentialRampToValueAtTime(p, s + attack);
  else g.gain.linearRampToValueAtTime(p, s + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, s + attack + decay);
  g.connect(v.out);
  v.nodes.push(g);
  return g;
}

function tone(v: Voice, type: OscillatorType, f0: number, f1: number, peak: number, at: number, attack: number, decay: number, glide = decay): OscillatorNode {
  const g = env(v, peak, at, attack, decay);
  const o = v.ctx.createOscillator();
  o.type = type;
  const s = v.t + at;
  o.frequency.setValueAtTime(f0, s);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, s + attack + glide);
  o.connect(g);
  o.start(s);
  o.stop(s + attack + decay + 0.03);
  v.nodes.push(o);
  return o;
}

function hiss(
  v: Voice,
  type: BiquadFilterType,
  f0: number,
  f1: number,
  q: number,
  peak: number,
  at: number,
  attack: number,
  decay: number,
  rise: "exp" | "lin" = "exp",
): void {
  const g = env(v, peak, at, attack, decay, rise);
  const f = v.ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  const s = v.t + at;
  f.frequency.setValueAtTime(f0, s);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, s + attack + decay);
  f.connect(g);
  const src = v.ctx.createBufferSource();
  src.buffer = noise(v.ctx);
  src.connect(f);
  src.start(s, Math.random() * 0.5);
  src.stop(s + attack + decay + 0.03);
  v.nodes.push(f, src);
}

function swell(v: Voice, type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, at: number, len: number): void {
  const g = v.ctx.createGain();
  const s = v.t + at;
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), s + len);
  g.gain.linearRampToValueAtTime(0.0001, s + len + 0.018);
  g.connect(v.out);
  const f = v.ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, s);
  f.frequency.exponentialRampToValueAtTime(f1, s + len);
  f.connect(g);
  const src = v.ctx.createBufferSource();
  src.buffer = noise(v.ctx);
  src.connect(f);
  src.start(s, Math.random() * 0.5);
  src.stop(s + len + 0.04);
  v.nodes.push(g, f, src);
}

function thump(v: Voice, f0: number, peak: number, at: number, decay: number): void {
  tone(v, "sine", f0, f0 * 0.36, peak, at, 0.003, decay, decay * 0.7);
  hiss(v, "lowpass", 900, 260, 0.7, peak * 0.42, at, 0.002, decay * 0.45);
}

function metal(v: Voice, base: number, peak: number, at: number, decay: number): void {
  hiss(v, "highpass", 3800, 3800, 0.8, peak * 1.2, at, 0.001, 0.012);
  tone(v, "triangle", base, base * 0.992, peak, at, 0.0015, decay);
  tone(v, "sine", base * 1.513, base * 1.5, peak * 0.6, at, 0.0015, decay * 0.75);
  tone(v, "sine", base * 2.414, base * 2.4, peak * 0.32, at, 0.001, decay * 0.5);
  tone(v, "sine", base * 3.86, base * 3.84, peak * 0.14, at, 0.001, decay * 0.3);
}

function bell(v: Voice, f: number, peak: number, at: number, len: number): void {
  const parts: [number, number, number][] = [
    [0.5, 0.55, 1],
    [1, 1, 0.82],
    [1.19, 0.42, 0.62],
    [1.5, 0.34, 0.5],
    [2, 0.3, 0.38],
    [2.74, 0.16, 0.26],
    [3.76, 0.08, 0.18],
  ];
  for (const [r, g, d] of parts) tone(v, "sine", f * r, f * r * 0.998, peak * g, at, 0.004, len * d);
}

function chain(v: Voice, at: number, peak: number, k: number): void {
  hiss(v, "bandpass", 2600 * k, 2200 * k, 1.6, peak * 3, at, 0.001, 0.035);
  tone(v, "square", 1720 * k, 1600 * k, peak * 0.3, at, 0.001, 0.04);
  tone(v, "triangle", 2470 * k, 2400 * k, peak * 0.9, at, 0.001, 0.05);
}

export function playUiSynth(ctx: BaseAudioContext, dest: AudioNode, kind: UiSynthKind, volume: number): number {
  const out = ctx.createGain();
  out.gain.value = Math.max(0, Math.min(1.6, volume));
  out.connect(dest);
  const v: Voice = { ctx, out, t: ctx.currentTime + 0.002, nodes: [out] };
  const r = 1 + (Math.random() * 2 - 1) * 0.03;
  let len = 0.3;
  switch (kind) {
    case "hover": {
      hiss(v, "bandpass", 3400 * r, 5600 * r, 2.2, 0.3, 0, 0.012, 0.055);
      tone(v, "sine", 2900 * r, 3100 * r, 0.03, 0.004, 0.003, 0.045);
      hiss(v, "lowpass", 420, 260, 0.8, 0.16, 0, 0.018, 0.065);
      len = 0.1;
      break;
    }
    case "tab": {
      for (let i = 0; i < 3; i++) {
        const at = i * 0.027;
        hiss(v, "highpass", 4200, 4200, 0.9, 0.16, at, 0.001, 0.006);
        tone(v, "triangle", (880 + i * 170) * r, (820 + i * 160) * r, 0.07, at, 0.001, 0.022);
      }
      tone(v, "sine", 260 * r, 140, 0.12, 0.054, 0.002, 0.06);
      len = 0.16;
      break;
    }
    case "press": {
      thump(v, 128 * r, 0.3, 0, 0.15);
      hiss(v, "bandpass", 1500, 700, 1.1, 0.1, 0, 0.002, 0.05);
      hiss(v, "highpass", 3200, 3200, 0.7, 0.07, 0, 0.001, 0.008);
      len = 0.2;
      break;
    }
    case "confirm": {
      swell(v, "bandpass", 1800 * r, 6200 * r, 1.6, 0.11, 0, 0.17);
      tone(v, "sawtooth", 3200 * r, 4100 * r, 0.006, 0.02, 0.12, 0.05);
      metal(v, 1480 * r, 0.075, 0.172, 0.32);
      thump(v, 104 * r, 0.36, 0.168, 0.2);
      len = 0.55;
      break;
    }
    case "back": {
      swell(v, "lowpass", 260, 1500, 0.9, 0.2, 0, 0.16);
      const g = v.ctx.createGain();
      const s = v.t;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.16, s + 0.15);
      g.gain.linearRampToValueAtTime(0.0001, s + 0.17);
      g.connect(v.out);
      const o = v.ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(95 * r, s);
      o.frequency.exponentialRampToValueAtTime(190 * r, s + 0.16);
      o.connect(g);
      o.start(s);
      o.stop(s + 0.2);
      v.nodes.push(g, o);
      len = 0.22;
      break;
    }
    case "open": {
      hiss(v, "lowpass", 140, 360, 1.2, 0.22, 0, 0.09, 0.42);
      const creak = tone(v, "sawtooth", 150 * r, 128 * r, 0.03, 0.03, 0.05, 0.3, 0.3);
      const lfo = v.ctx.createOscillator();
      const lg = v.ctx.createGain();
      lfo.frequency.value = 23;
      lg.gain.value = 9;
      lfo.connect(lg);
      lg.connect(creak.frequency);
      lfo.start(v.t);
      lfo.stop(v.t + 0.42);
      v.nodes.push(lfo, lg);
      hiss(v, "bandpass", 900, 1300, 6, 0.04, 0.04, 0.06, 0.26);
      thump(v, 86 * r, 0.34, 0.34, 0.24);
      metal(v, 620 * r, 0.03, 0.34, 0.3);
      len = 0.75;
      break;
    }
    case "close": {
      swell(v, "lowpass", 700, 220, 0.8, 0.12, 0, 0.06);
      thump(v, 112 * r, 0.36, 0.06, 0.2);
      hiss(v, "lowpass", 1400, 400, 0.8, 0.2, 0.06, 0.002, 0.09);
      hiss(v, "bandpass", 2400, 1800, 1.2, 0.05, 0.062, 0.002, 0.05);
      len = 0.4;
      break;
    }
    case "ready": {
      bell(v, 392 * r, 0.09, 0, 0.9);
      hiss(v, "bandpass", 700, 1800, 1.2, 0.05, 0, 0.05, 0.22);
      len = 1;
      break;
    }
    case "ultReady": {
      bell(v, 261.6 * r, 0.12, 0, 1.4);
      bell(v, 392 * r, 0.06, 0.08, 1.1);
      swell(v, "bandpass", 400, 2600, 1, 0.08, 0, 0.2);
      hiss(v, "lowpass", 900, 300, 0.8, 0.09, 0.2, 0.01, 0.5);
      len = 1.5;
      break;
    }
    case "equip": {
      chain(v, 0, 0.09, 1.3);
      metal(v, 1900 * r, 0.05, 0.055, 0.12);
      thump(v, 140 * r, 0.3, 0.055, 0.12);
      len = 0.3;
      break;
    }
    case "forge": {
      metal(v, 1250 * r, 0.1, 0, 0.55);
      thump(v, 92 * r, 0.42, 0, 0.22);
      for (const [f, g] of [[110, 0.05], [164.8, 0.04], [220, 0.035], [261.6, 0.02]] as const) tone(v, "sine", f * r, f * r, g, 0.03, 0.05, 0.8);
      len = 1;
      break;
    }
    case "error": {
      chain(v, 0, 0.11, 1);
      chain(v, 0.045, 0.09, 0.9);
      chain(v, 0.1, 0.07, 1.08);
      const g = env(v, 0.22, 0, 0.02, 0.24);
      const f = v.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 320;
      f.connect(g);
      const o = v.ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(74, v.t);
      o.frequency.exponentialRampToValueAtTime(58, v.t + 0.26);
      o.connect(f);
      o.start(v.t);
      o.stop(v.t + 0.3);
      v.nodes.push(f, o);
      len = 0.34;
      break;
    }
  }
  const nodes = v.nodes;
  setTimeout(() => {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
      }
    }
  }, (len + 0.3) * 1000);
  return len;
}
