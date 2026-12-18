import type { PresentationContext } from "../game/context";
import type { SfxPlayer } from "./sfxPlayer";

function makeGate(): (key: string, ms: number) => boolean {
  const last = new Map<string, number>();
  return (key, ms) => {
    const now = performance.now();
    const prev = last.get(key);
    if (prev !== undefined && now - prev < ms) return false;
    last.set(key, now);
    return true;
  };
}

const ORB_RATE: Record<string, number> = { fire: 1.15, ice: 1.45, lightning: 1.6, poison: 1.2, shadow: 0.9 };

export function bindRunAudio(ctx: PresentationContext, sfx: SfxPlayer): Array<() => void> {
  const bus = ctx.bus;
  const gate = makeGate();
  const isLocal = (id: number): boolean => {
    const e = ctx.sim.getEntity(id);
    return !!e && e.kind === "player" && e.playerId === ctx.localPlayer;
  };
  const localPos = (): { x: number; z: number } | null => {
    const me = ctx.sim.getPlayerEntity(ctx.localPlayer);
    return me ? { x: me.x, z: me.z } : null;
  };

  return [
    bus.on("rewardOffer", (e) => {
      if (e.playerId !== ctx.localPlayer) return;
      sfx.play("ui_confirm", { volume: 0.55, rate: e.rare ? 1.15 : 1 });
      if (e.rare) sfx.play("combo_tier_up", { index: 2, volume: 0.5, jitter: 0 });
    }),
    bus.on("rewardPicked", (e) => {
      sfx.play("reward_pick", { volume: e.playerId === ctx.localPlayer ? 1 : 0.6 });
    }),
    bus.on("doorOpen", () => {
      sfx.play("door_open");
    }),
    bus.on("roomClear", (e) => {
      if (e.kind === "boss") return;
      sfx.play("room_clear", { volume: e.kind === "elite" ? 1 : 0.85, jitter: 0.02 });
    }),
    bus.on("hazard", (e) => {
      const me = localPos();
      const far = me ? Math.hypot(me.x - e.x, me.z - e.z) > 14 : false;
      const vol = far ? 0.5 : 1;
      if (e.phase === "warn") {
        if (e.hits === "heroes" && gate("hazardWarn", 400)) sfx.play("telegraph_warn", { volume: 0.7 * vol, rate: 1.1 });
        return;
      }
      if (!gate(`hazardStrike:${e.kind}`, 120)) return;
      switch (e.kind) {
        case "afterimage":
          sfx.play("skill_crescent", { volume: 0.55, rate: 1.35 });
          sfx.play("hit_crit", { volume: 0.35, rate: 1.2 });
          break;
        case "slam":
          sfx.play("hit_armor", { volume: 0.9 * vol, rate: 0.5 });
          sfx.play("swing_heavy", { volume: 0.7 * vol, rate: 0.55 });
          break;
        case "spore":
          sfx.play("explode", { volume: 0.75 * vol, rate: 1.2 });
          break;
        case "bloat":
          sfx.play("explode", { volume: 1 * vol, rate: 0.78 });
          sfx.play("hit_flesh", { volume: 0.5 * vol, rate: 0.6 });
          break;
        case "crystal":
          sfx.play("crystal_rise", { volume: 0.9 * vol });
          break;
        case "tide":
          sfx.play("water_column", { volume: 0.9 * vol });
          break;
        case "shadow":
          sfx.play("skill_crescent", { volume: 0.5 * vol, rate: 0.75 });
          sfx.play("knife_throw", { volume: 0.6 * vol, rate: 0.8 });
          break;
        case "quake":
          sfx.play("explode", { volume: 0.7 * vol, rate: 0.55 });
          sfx.play("hit_armor", { volume: 0.6 * vol, rate: 0.45 });
          break;
        case "root":
        case "thorn":
          sfx.play("swing_heavy", { volume: 0.7 * vol, rate: e.kind === "thorn" ? 0.8 : 0.62 });
          sfx.play("hit_flesh", { volume: 0.6 * vol, rate: 0.6 });
          break;
        default:
          sfx.play("swing_heavy", { volume: 0.7 * vol, rate: 0.6 });
          break;
      }
    }),
    bus.on("heal", (e) => {
      if (e.source === "regen" || e.source === "rally") return;
      if (!isLocal(e.id) || !gate("heal", 450)) return;
      sfx.play("pickup", { volume: 0.55, rate: 1.25 });
    }),
    bus.on("bossPhase", (e) => {
      sfx.play("boss_phase", { index: (e.phase + 1) % 2, jitter: 0.02 });
      sfx.play("hit_crit", { volume: 0.45, rate: 0.55 });
    }),
    bus.on("runEnd", (e) => {
      sfx.play(e.victory ? "run_victory" : "run_defeat", { jitter: 0 });
    }),
    bus.on("hit", (e) => {
      if (!e.moveId.startsWith("orb_") || e.killed) return;
      if (!gate("orbHit", 160)) return;
      const el = e.moveId.slice(4);
      sfx.play(el === "lightning" ? "hit_crit" : "hit_flesh", { volume: el === "lightning" ? 0.12 : 0.25, rate: ORB_RATE[el] ?? 1.2, jitter: 0.08 });
    }),
  ];
}
