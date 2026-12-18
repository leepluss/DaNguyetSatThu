import { playUiSynth, type UiSynthKind } from "./uiSynth";

export interface SoundDef {
  files: string[];
  volume: number;
  cooldownMs: number;
  pick: "random" | "index" | "loop";
  loop: boolean;
  category: string;
}

interface Manifest {
  version: number;
  sounds: Record<string, SoundDef>;
}

export interface PlayOptions {
  volume?: number;
  rate?: number;
  index?: number;
  jitter?: number;
}

interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  start: number;
}

interface LoopVoice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

const MAX_VOICES = 12;
const LOOP_RAMP = 0.015;

export class SfxPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private manifest: Manifest | null = null;
  private readonly buffers = new Map<string, Array<AudioBuffer | null>>();
  private readonly lastPlay = new Map<string, number>();
  private readonly lastPick = new Map<string, number>();
  private readonly voices: Voice[] = [];
  private readonly loops = new Map<string, LoopVoice>();
  private volume = 1;
  private disposed = false;
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    const Ctor = typeof window !== "undefined" ? window.AudioContext : undefined;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor({ latencyHint: "interactive" });
    } catch {
      this.ctx = null;
      return;
    }
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;
    comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(comp);
    void this.load();
  }

  unlock(): void {
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }

  get context(): AudioContext | null {
    return this.ctx;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
  }

  has(name: string): boolean {
    const list = this.buffers.get(name);
    return !!list && list.some((b) => b !== null);
  }

  play(name: string, opts: PlayOptions = {}): boolean {
    const ctx = this.ctx;
    const master = this.master;
    const def = this.manifest?.sounds[name];
    if (!ctx || !master || !def || ctx.state !== "running") return false;
    const list = this.buffers.get(name);
    if (!list) return false;
    const now = ctx.currentTime * 1000;
    const last = this.lastPlay.get(name);
    if (last !== undefined && now - last < def.cooldownMs) return false;
    const idx = this.pickIndex(name, def, list, opts.index);
    const buffer = idx >= 0 ? list[idx] : null;
    if (!buffer) return false;
    this.lastPlay.set(name, now);
    this.lastPick.set(name, idx);

    while (this.voices.length >= MAX_VOICES) {
      const old = this.voices.shift();
      if (old) this.stopVoice(old.src, old.gain);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const jitter = opts.jitter ?? 0.05;
    src.playbackRate.value = (opts.rate ?? 1) * (1 + (Math.random() * 2 - 1) * jitter);
    const gain = ctx.createGain();
    gain.gain.value = def.volume * (opts.volume ?? 1);
    src.connect(gain);
    gain.connect(master);
    const voice: Voice = { src, gain, start: now };
    this.voices.push(voice);
    src.onended = () => {
      const i = this.voices.indexOf(voice);
      if (i >= 0) this.voices.splice(i, 1);
      src.disconnect();
      gain.disconnect();
    };
    src.start();
    return true;
  }

  synth(kind: UiSynthKind, volume = 1): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state !== "running" || volume <= 0) return;
    playUiSynth(ctx, master, kind, volume);
  }

  heartbeat(volume = 1): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || ctx.state !== "running" || volume <= 0) return;
    const t = ctx.currentTime;
    const peak = Math.max(0.0002, Math.min(1, volume) * 0.6);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    out.connect(master);
    const parts: Array<[OscillatorType, number, number, number]> = [
      ["sine", 96, 44, 1],
      ["triangle", 200, 92, 0.32],
    ];
    let left = parts.length;
    for (const [type, f0, f1, level] of parts) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + 0.13);
      const g = ctx.createGain();
      g.gain.value = level;
      osc.connect(g);
      g.connect(out);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
        if (--left === 0) out.disconnect();
      };
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  startLoop(name: string, key: string, volume = 1): void {
    const ctx = this.ctx;
    const master = this.master;
    const def = this.manifest?.sounds[name];
    if (!ctx || !master || !def || ctx.state !== "running" || this.loops.has(key)) return;
    const buffer = this.buffers.get(name)?.[0];
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(def.volume * volume, t + LOOP_RAMP);
    src.connect(gain);
    gain.connect(master);
    src.start(t, Math.random() * buffer.duration);
    this.loops.set(key, { src, gain });
  }

  stopLoop(key: string): void {
    const v = this.loops.get(key);
    if (!v) return;
    this.loops.delete(key);
    this.stopVoice(v.src, v.gain);
  }

  hasLoop(key: string): boolean {
    return this.loops.has(key);
  }

  loopKeys(): IterableIterator<string> {
    return this.loops.keys();
  }

  dispose(): void {
    this.disposed = true;
    for (const key of [...this.loops.keys()]) this.stopLoop(key);
    for (const v of this.voices) {
      try {
        v.src.stop();
      } catch {
      }
    }
    this.voices.length = 0;
    this.buffers.clear();
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = null;
    this.master = null;
  }

  private stopVoice(src: AudioBufferSourceNode, gain: GainNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + LOOP_RAMP);
    try {
      src.stop(t + LOOP_RAMP + 0.005);
    } catch {
    }
  }

  private pickIndex(name: string, def: SoundDef, list: Array<AudioBuffer | null>, wanted: number | undefined): number {
    const n = list.length;
    if (n === 0) return -1;
    if (def.pick === "index" || wanted !== undefined) {
      const i = Math.max(0, Math.min(n - 1, wanted ?? 0));
      return list[i] ? i : list.findIndex((b) => b !== null);
    }
    if (n === 1) return 0;
    const prev = this.lastPick.get(name) ?? -1;
    let i = Math.floor(Math.random() * (n - 1));
    if (i >= prev && prev >= 0) i++;
    if (!list[i]) i = list.findIndex((b) => b !== null);
    return i;
  }

  private async load(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;
    let manifest: Manifest;
    try {
      const res = await fetch(this.baseUrl + "manifest.json");
      if (!res.ok) return;
      manifest = (await res.json()) as Manifest;
    } catch {
      return;
    }
    if (this.disposed) return;
    this.manifest = manifest;
    const jobs: Promise<void>[] = [];
    for (const [name, def] of Object.entries(manifest.sounds)) {
      const slots: Array<AudioBuffer | null> = def.files.map(() => null);
      this.buffers.set(name, slots);
      def.files.forEach((file, i) => {
        jobs.push(
          (async () => {
            try {
              const res = await fetch(this.baseUrl + file);
              if (!res.ok) return;
              const data = await res.arrayBuffer();
              if (this.disposed || !this.ctx) return;
              slots[i] = await this.ctx.decodeAudioData(data);
            } catch {
            }
          })(),
        );
      });
    }
    await Promise.all(jobs);
  }
}
