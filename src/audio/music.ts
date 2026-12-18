import type { PresentationContext } from "../game/context";
import { chapterOfStage } from "../data/chapters";

export type MusicTrack = "camp" | "forest" | "crystal" | "sunken" | "boss";

const TRACK_GAIN: Record<MusicTrack, number> = { camp: 1, forest: 0.7, crystal: 0.7, sunken: 0.7, boss: 0.7 };

export const MUSIC_CROSSFADE = 1.2;

const MUFFLE_OPEN_HZ = 20000;
const MUFFLE_SHUT_HZ = 650;

interface Playing {
  track: MusicTrack;
  src: AudioBufferSourceNode;
  gain: GainNode;
}

function formats(): string[] {
  try {
    const a = document.createElement("audio");
    if (a.canPlayType('audio/ogg; codecs="vorbis"') === "") return ["m4a", "ogg"];
  } catch {
  }
  return ["ogg", "m4a"];
}

export class MusicPlayer {
  private readonly ctx: AudioContext | null;
  private readonly out: GainNode | null = null;
  private readonly duckNode: GainNode | null = null;
  private readonly muffleNode: BiquadFilterNode | null = null;
  private readonly cache = new Map<MusicTrack, Promise<AudioBuffer | null>>();
  private readonly exts: string[];
  private current: Playing | null = null;
  private wanted: MusicTrack | null = null;
  private prefetched: MusicTrack | null = null;
  private readonly baseUrl: string;
  private volume = 0.6;
  private disposed = false;

  constructor(ctx: AudioContext | null, baseUrl: string) {
    this.ctx = ctx;
    this.baseUrl = baseUrl;
    this.exts = formats();
    if (!ctx) return;
    try {
      this.out = ctx.createGain();
      this.out.gain.value = this.volume;
      this.duckNode = ctx.createGain();
      this.muffleNode = ctx.createBiquadFilter();
      this.muffleNode.type = "lowpass";
      this.muffleNode.frequency.value = MUFFLE_OPEN_HZ;
      this.muffleNode.Q.value = 0.7;
      this.duckNode.connect(this.muffleNode);
      this.muffleNode.connect(this.out);
      this.out.connect(ctx.destination);
    } catch {
      this.out = null;
      this.duckNode = null;
      this.muffleNode = null;
    }
  }

  setMuffle(amount: number, seconds: number): void {
    const ctx = this.ctx;
    const f = this.muffleNode?.frequency;
    if (!ctx || !f) return;
    const a = Math.max(0, Math.min(1, Number.isFinite(amount) ? amount : 0));
    const hz = MUFFLE_OPEN_HZ * Math.pow(MUFFLE_SHUT_HZ / MUFFLE_OPEN_HZ, a);
    const t = ctx.currentTime;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.exponentialRampToValueAtTime(hz, t + Math.max(0.01, seconds));
  }

  get playing(): MusicTrack | null {
    return this.current?.track ?? null;
  }

  get requested(): MusicTrack | null {
    return this.wanted;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
    const ctx = this.ctx;
    if (ctx && this.out) this.out.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.03);
  }

  setDuck(level: number, seconds: number): void {
    const ctx = this.ctx;
    const g = this.duckNode?.gain;
    if (!ctx || !g) return;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(Math.max(0, Math.min(1, level)), t + Math.max(0.01, seconds));
  }

  dip(level: number, hold: number, release: number): void {
    const ctx = this.ctx;
    const g = this.duckNode?.gain;
    if (!ctx || !g || g.value < 0.99) return;
    const t = ctx.currentTime;
    const lv = Math.max(0, Math.min(1, level));
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(lv, t + 0.04);
    g.setValueAtTime(lv, t + 0.04 + Math.max(0, hold));
    g.linearRampToValueAtTime(1, t + 0.04 + Math.max(0, hold) + Math.max(0.01, release));
  }

  play(track: MusicTrack | null, fade = MUSIC_CROSSFADE): void {
    if (this.disposed) return;
    this.wanted = track;
    if (!track) {
      this.fadeOut(fade);
      this.evict();
      return;
    }
    if (this.current?.track === track) return;
    void this.load(track).then((buf) => {
      if (this.disposed || this.wanted !== track || !buf) return;
      this.start(track, buf, fade);
    });
  }

  prefetch(track: MusicTrack): void {
    if (this.disposed || !this.ctx) return;
    this.prefetched = track;
    void this.load(track);
  }

  dispose(): void {
    this.disposed = true;
    const cur = this.current;
    this.current = null;
    if (cur) {
      try {
        cur.src.stop();
      } catch {
      }
      cur.src.disconnect();
      cur.gain.disconnect();
    }
    this.cache.clear();
    this.out?.disconnect();
    this.duckNode?.disconnect();
    this.muffleNode?.disconnect();
  }

  private start(track: MusicTrack, buffer: AudioBuffer, fade: number): void {
    const ctx = this.ctx;
    const bus = this.duckNode;
    if (!ctx || !bus || this.current?.track === track) return;
    this.fadeOut(fade);
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(TRACK_GAIN[track], t + Math.max(0.01, fade));
      src.connect(gain);
      gain.connect(bus);
      src.start(t);
      this.current = { track, src, gain };    } catch {
      this.current = null;
    }
    this.evict();
  }

  private fadeOut(fade: number): void {
    const ctx = this.ctx;
    const cur = this.current;
    this.current = null;
    if (!ctx || !cur) return;
    const t = ctx.currentTime;
    const g = cur.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + Math.max(0.01, fade));
    cur.src.onended = () => {
      cur.src.disconnect();
      cur.gain.disconnect();
    };
    try {
      cur.src.stop(t + Math.max(0.01, fade) + 0.05);
    } catch {
    }
  }

  private evict(): void {
    for (const key of [...this.cache.keys()]) {
      if (key !== this.current?.track && key !== this.wanted && key !== this.prefetched) this.cache.delete(key);
    }
    if (this.prefetched && this.prefetched === this.current?.track) this.prefetched = null;
  }

  private load(track: MusicTrack): Promise<AudioBuffer | null> {
    let p = this.cache.get(track);
    if (!p) {
      p = this.fetchDecode(track);
      this.cache.set(track, p);
      void p.then((buf) => {
        if (!buf && this.cache.get(track) === p) this.cache.delete(track);
      });
    }
    return p;
  }

  private async fetchDecode(track: MusicTrack): Promise<AudioBuffer | null> {
    for (const ext of this.exts) {
      const ctx = this.ctx;
      if (!ctx || this.disposed) return null;
      try {
        const res = await fetch(`${this.baseUrl}${track}.${ext}`);
        if (!res.ok) continue;
        const data = await res.arrayBuffer();
        if (this.disposed) return null;
        return await ctx.decodeAudioData(data);
      } catch {
      }
    }
    return null;
  }
}

export function trackForStage(stageId: string): MusicTrack {
  const theme = stageId ? chapterOfStage(stageId)?.theme : undefined;
  return theme === "crystal" || theme === "sunken" ? theme : "forest";
}

export function bindMusic(ctx: PresentationContext, music: MusicPlayer): Array<() => void> {
  const forMode = (mode: string): void => {
    if (mode === "camp") {
      music.setDuck(1, 0.6);
      music.play("camp");
    } else if (mode === "run") {
      music.setDuck(1, 0.6);
      music.play(trackForStage(ctx.app.stageId));
    }
  };
  const applyVolume = (): void => {
    try {
      music.setVolume(ctx.meta.data.settings.musicVolume);
    } catch {
    }
  };
  applyVolume();
  forMode(ctx.app.mode);
  return [
    ctx.app.onMode(forMode),
    ctx.meta.onChange(applyVolume),
    ctx.bus.on("runStart", (e) => {
      music.setDuck(1, 0.6);
      music.play(trackForStage(e.stageId));
    }),
    ctx.bus.on("roomEnter", (e) => {
      if (e.kind === "boss") music.play("boss");
      else if (e.index + 2 >= e.total) music.prefetch("boss");
    }),
    ctx.bus.on("runEnd", () => {
      music.setDuck(0.3, 1.5);
    }),
  ];
}
