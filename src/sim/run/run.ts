import { depthScale, normDepth } from "../../data/depth";
import { getReward, REWARD_TUNING } from "../../data/rewards";
import { getTrait, ROOM_TUNING, stageById } from "../../data/stages";
import type { RoomSpec, StageConfig, StarCondition, TraitDef } from "../../data/stages";
import { SIM_HZ, secondsToTicks } from "../core/constants";
import type { EntityKind, PlayerEntity, Team } from "../core/entity";
import { Rng } from "../core/rng";
import type { PlayerSlot } from "../core/scenario";
import type { CommandFrame, World } from "../core/world";
import { bossSpawnPoint, isBossArchetype } from "../enemy/boss";
import { addHazard, clearHazards } from "./hazards";
import { applyReward, healPlayer, refreshPlayerMods, rollRewardChoices } from "./rewardOffer";
import { beginCalm } from "./recovery";
import { generateRoomWaves, roomArena, roomSeed } from "./roomGen";
import { coopEnemyScale, reviveAllDowned, updateRevives } from "./revive";
import { createRunState } from "./runState";
import type { RunPlayerState, RunState } from "./runState";

const spawnAt = { x: 0, z: 0 };

const LINE_SPACING = 1.5;

const TRAIT_HAZARD_HITSTOP = 0.06;

export class RunDirector {
  state: RunState = createRunState();
  protected readonly world: World;
  protected stage: StageConfig | null = null;
  private hazardTraits: TraitDef[] = [];
  private playerIds: number[] = [];

  constructor(world: World) {
    this.world = world;
  }

  get stageConfig(): StageConfig | null {
    return this.stage;
  }

  get room(): RoomSpec | null {
    return this.stage?.rooms[this.state.roomIndex] ?? null;
  }

  start(stage: StageConfig, players: ReadonlyArray<PlayerSlot>, depth = 0): void {
    if (stage.rooms.length === 0) throw new Error(`Stage ${stage.id} không có phòng nào`);
    const s = createRunState();
    s.stageId = stage.id;
    s.depth = normDepth(depth);
    s.roomTotal = stage.rooms.length;
    this.state = s;
    players.forEach((slot, i) => {
      const p = this.world.spawnPlayer(slot.playerId, slot.heroId, (i - (players.length - 1) / 2) * LINE_SPACING, 0);
      if (slot.look) p.look = { ...slot.look };
      const rp: RunPlayerState = { rewards: {}, order: [], offer: null };
      if (slot.bonus) rp.bonus = slot.bonus;
      s.players[slot.playerId] = rp;
      if (rp.bonus) {
        refreshPlayerMods(p, rp);
        p.hp = p.maxHp;
      }
    });
    this.bindStage(stage);
    this.world.emit({
      type: "runStart",
      tick: this.world.tick,
      stageId: stage.id,
      roomTotal: s.roomTotal,
      traits: stage.traits.slice(),
    });
    this.enterRoom(0);
  }

  update(commands: CommandFrame): void {
    const s = this.state;
    if (!this.stage) return;
    if (s.phase !== "fighting" && s.phase !== "reward" && s.phase !== "door") return;
    if (this.allPlayersDown()) {
      this.finish(false);
      return;
    }
    s.phaseTicks++;
    if (this.playerIds.length > 1) updateRevives(this.world, this.playerIds);
    if (s.phase === "fighting") this.updateFighting();
    else if (s.phase === "reward") this.updateReward(commands);
    else this.updateDoor();
  }

  reset(): void {
    this.state = createRunState();
    this.bindStage(null);
    this.world.director.stop();
  }

  skipRoom(): void {
    if (this.state.phase !== "fighting") return;
    this.removeAll("enemy");
    const d = this.world.director.getState();
    this.world.director.setState({ ...d, phase: "clear" });
  }

  grantReward(playerId: number, rewardId: string): void {
    const p = this.world.getPlayerEntity(playerId);
    const def = getReward(rewardId);
    if (!p || !def) return;
    let rp = this.state.players[playerId];
    if (!rp) {
      rp = { rewards: {}, order: [], offer: null };
      this.state.players[playerId] = rp;
      this.playerIds = sortedIds(this.state);
    }
    const cur = rp.rewards[def.id] ?? 0;
    if (!def.instant && cur >= def.maxLevel) return;
    applyReward(this.world, p, rp, def.id, def.instant ? 1 : cur + 1);
  }

  removePlayer(playerId: number): void {
    const p = this.world.getPlayerEntity(playerId);
    if (p) this.world.despawn(p.id, "removed");
    if (this.state.players[playerId]) {
      delete this.state.players[playerId];
      this.playerIds = sortedIds(this.state);
    }
  }

  getState(): RunState {
    return this.state;
  }

  setState(state: RunState): void {
    this.state = state;
    const stage = stageById(state.stageId) ?? null;
    this.bindStage(stage);
    if (!stage || state.phase === "idle") return;
    const room = stage.rooms[state.roomIndex];
    if (room) this.world.director.setArena(this.arenaFor(room, state.roomVariant, state.roomIndex));
  }

  private bindStage(stage: StageConfig | null): void {
    this.stage = stage;
    this.hazardTraits = [];
    if (stage) {
      for (const id of stage.traits) {
        const t = getTrait(id);
        if (t?.hazard) this.hazardTraits.push(t);
      }
    }
    this.playerIds = sortedIds(this.state);
  }

  private arenaFor(room: RoomSpec, variant: number, index: number) {
    return roomArena(room, generateRoomWaves(room, new Rng(roomSeed(variant, index))));
  }

  private enterRoom(index: number): void {
    const stage = this.stage!;
    const room = stage.rooms[index]!;
    const w = this.world;
    const s = this.state;

    w.arenaHalfSize = room.halfSize;
    clearHazards(w);
    this.removeAll("projectile");
    this.placePlayers(room.halfSize);

    let hpMul = 1;
    let dmgMul = 1;
    let speedMul = 1;
    let gaugeMul = 1;
    for (const id of stage.traits) {
      const t = getTrait(id);
      if (!t) continue;
      hpMul *= t.enemyHpMul;
      dmgMul *= t.enemyDamageMul;
      speedMul *= t.enemySpeedMul;
      gaugeMul *= t.gaugeGainMul;
    }
    const coop = coopEnemyScale(this.playerIds.length);
    const deep = depthScale(s.depth);
    s.enemyHpMul = hpMul * stage.baseHpMul * (1 + index * stage.hpGrowthPerRoom) * coop.hp * deep.hp;
    s.enemyDamageMul = dmgMul * stage.baseDamageMul * (1 + index * stage.damageGrowthPerRoom) * coop.damage * deep.damage;
    s.enemySpeedMul = speedMul * deep.speed;
    s.gaugeGainMul = gaugeMul;

    s.roomIndex = index;
    s.roomKind = room.kind;
    s.roomVariant = w.rng.int(0, 1000000);
    s.bossId = 0;
    s.doorX = 0;
    s.doorZ = 0;
    s.phaseTicks = 0;
    for (const pid of this.playerIds) {
      const rp = s.players[pid];
      if (rp) rp.offer = null;
    }
    this.updateTraitTimer();

    w.director.reset(this.arenaFor(room, s.roomVariant, index));
    w.emit({
      type: "roomEnter",
      tick: w.tick,
      index,
      total: s.roomTotal,
      kind: room.kind,
      halfSize: room.halfSize,
      variant: s.roomVariant,
    });
    s.phase = "fighting";
  }

  private placePlayers(halfSize: number): void {
    const alive: PlayerEntity[] = [];
    for (const pid of this.playerIds) {
      const p = this.world.getPlayerEntity(pid);
      if (!p) continue;
      if (p.action !== "dead") alive.push(p);
      else {
        const lim = halfSize - p.radius;
        teleport(p, clamp(p.x, -lim, lim), clamp(p.z, -lim, lim), p.fx, p.fz);
      }
    }
    const z = -halfSize + ROOM_TUNING.entryInset;
    alive.forEach((p, i) => {
      teleport(p, (i - (alive.length - 1) / 2) * LINE_SPACING, z, 0, 1);
      p.aimX = 0;
      p.aimZ = 1;
    });
  }

  private updateFighting(): void {
    const s = this.state;
    s.stats.ticks++;
    if (s.roomKind === "boss" && this.bossDown()) {
      this.clearRoom();
      return;
    }
    if (this.world.director.phase === "clear") {
      this.clearRoom();
      return;
    }
    this.updateTraits();
  }

  private bossDown(): boolean {
    const s = this.state;
    const w = this.world;
    if (s.bossId === 0) {
      for (const e of w.entities()) {
        if (e.kind === "enemy" && isBossArchetype(e.archetype)) {
          s.bossId = e.id;
          bossSpawnPoint(w, e.archetype, spawnAt);
          e.x = e.prevX = spawnAt.x;
          e.z = e.prevZ = spawnAt.z;
          e.fx = e.prevFx = 0;
          e.fz = e.prevFz = -1;
          break;
        }
      }
      return false;
    }
    const boss = w.getEntity(s.bossId);
    if (boss && boss.kind === "enemy") return false;
    s.bossId = 0;
    this.removeAll("enemy");
    return true;
  }

  private clearRoom(): void {
    const s = this.state;
    const w = this.world;
    w.emit({ type: "roomClear", tick: w.tick, index: s.roomIndex, kind: s.roomKind });
    s.stats.roomsCleared++;
    s.traitTimer = 0;
    clearHazards(w);

    if (s.roomIndex >= s.roomTotal - 1) {
      this.removeAll("enemy");
      this.removeAll("projectile", "monsters");
      this.finish(true);
      return;
    }

    if (this.playerIds.length > 1) reviveAllDowned(w, this.playerIds);
    for (const pid of this.playerIds) {
      const p = w.getPlayerEntity(pid);
      if (!p || p.action === "dead") continue;
      const pct = (REWARD_TUNING.healOnRoomClearPct + p.mods.roomHealAdd) * depthScale(s.depth).heal;
      healPlayer(w, p, Math.round(pct * p.maxHp), "room");
      beginCalm(w, p);
    }
    s.phase = "reward";
    s.phaseTicks = 0;
  }

  private updateReward(commands: CommandFrame): void {
    const s = this.state;
    const w = this.world;
    const delay = Math.max(1, secondsToTicks(ROOM_TUNING.rewardDelaySec));
    if (s.phaseTicks < delay) return;
    if (s.phaseTicks === delay) {
      const rare = s.roomKind === "elite";
      for (const pid of this.playerIds) {
        const rp = s.players[pid];
        if (!rp) continue;
        const p = w.getPlayerEntity(pid);
        if (!p || p.action === "dead") {
          rp.offer = null;
          continue;
        }
        rp.offer = rollRewardChoices(w.rng, rp, rare);
        w.emit({
          type: "rewardOffer",
          tick: w.tick,
          playerId: pid,
          choices: rp.offer.map((c) => ({ ...c })),
          rare,
        });
      }
    }

    let open = false;
    for (const pid of this.playerIds) {
      const rp = s.players[pid];
      if (!rp || !rp.offer) continue;
      const p = w.getPlayerEntity(pid);
      if (!p || p.action === "dead") {
        rp.offer = null;
        continue;
      }
      const choice = (commands.get(pid)?.choice ?? 0) | 0;
      const pick = choice >= 1 ? rp.offer[choice - 1] : undefined;
      if (!pick) {
        open = true;
        continue;
      }
      rp.offer = null;
      applyReward(w, p, rp, pick.rewardId, pick.level);
    }
    if (open) return;

    const half = this.stage!.rooms[s.roomIndex]!.halfSize;
    s.doorX = 0;
    s.doorZ = half - ROOM_TUNING.doorInset;
    s.phase = "door";
    s.phaseTicks = 0;
    w.emit({ type: "doorOpen", tick: w.tick, x: s.doorX, z: s.doorZ });
  }

  private updateDoor(): void {
    const s = this.state;
    const r = ROOM_TUNING.doorRadius;
    for (const pid of this.playerIds) {
      const p = this.world.getPlayerEntity(pid);
      if (!p || p.action === "dead") continue;
      const dx = p.x - s.doorX;
      const dz = p.z - s.doorZ;
      if (dx * dx + dz * dz <= r * r) {
        this.enterRoom(s.roomIndex + 1);
        return;
      }
    }
  }

  private finish(victory: boolean): void {
    const s = this.state;
    const conds = this.stage!.stars;
    const stars = conds.map((c) => victory && this.starMet(c));
    s.result = { victory, stars };
    s.phase = victory ? "victory" : "defeat";
    s.phaseTicks = 0;
    s.traitTimer = 0;
    for (const pid of this.playerIds) {
      const rp = s.players[pid];
      if (rp) rp.offer = null;
    }
    this.world.emit({
      type: "runEnd",
      tick: this.world.tick,
      victory,
      stars: stars.slice(),
      stats: { ...s.stats, killsBy: { ...s.stats.killsBy } },
    });
  }

  private starMet(c: StarCondition): boolean {
    const st = this.state.stats;
    switch (c.kind) {
      case "clear":
        return true;
      case "time":
        return st.ticks <= c.seconds * SIM_HZ;
      case "damageTaken":
        return st.damageTaken <= c.max;
    }
  }

  private updateTraits(): void {
    const s = this.state;
    if (s.roomKind === "boss" || this.hazardTraits.length === 0) {
      s.traitTimer = 0;
      return;
    }
    const w = this.world;
    for (const t of this.hazardTraits) {
      const hz = t.hazard!;
      const iv = Math.max(1, secondsToTicks(hz.intervalSec));
      if (s.phaseTicks % iv !== 0) continue;
      for (const pid of this.playerIds) {
        const p = w.getPlayerEntity(pid);
        if (!p || p.action === "dead") continue;
        addHazard(w, {
          kind: hz.kind,
          hits: "heroes",
          sourceId: 0,
          x: p.x,
          z: p.z,
          radius: hz.radius,
          delayTicks: secondsToTicks(hz.delaySec),
          damage: hz.damage,
          knockback: hz.knockback,
          hitstop: TRAIT_HAZARD_HITSTOP,
          stagger: 0,
          weight: 1,
          moveId: hz.kind,
        });
      }
    }
    this.updateTraitTimer();
  }

  private updateTraitTimer(): void {
    const s = this.state;
    if (s.roomKind === "boss" || this.hazardTraits.length === 0) {
      s.traitTimer = 0;
      return;
    }
    let next = Infinity;
    for (const t of this.hazardTraits) {
      const iv = Math.max(1, secondsToTicks(t.hazard!.intervalSec));
      next = Math.min(next, iv - (s.phaseTicks % iv));
    }
    s.traitTimer = next;
  }

  private allPlayersDown(): boolean {
    for (const pid of this.playerIds) {
      const p = this.world.getPlayerEntity(pid);
      if (p && p.action !== "dead") return false;
    }
    return true;
  }

  private removeAll(kind: EntityKind, team?: Team): void {
    const ids: number[] = [];
    for (const e of this.world.entities()) {
      if (e.kind === kind && (team === undefined || e.team === team)) ids.push(e.id);
    }
    for (const id of ids) this.world.despawn(id, "removed");
  }
}

function sortedIds(state: RunState): number[] {
  return Object.keys(state.players)
    .map(Number)
    .sort((a, b) => a - b);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function teleport(p: PlayerEntity, x: number, z: number, fx: number, fz: number): void {
  p.x = p.prevX = x;
  p.z = p.prevZ = z;
  p.fx = p.prevFx = fx;
  p.fz = p.prevFz = fz;
  p.vx = 0;
  p.vz = 0;
  p.kbX = 0;
  p.kbZ = 0;
}
