import { SANDBOX_ARENA } from "../data/arenas";
import { normDepth } from "../data/depth";
import type { ArenaConfig } from "../data/arenas";
import { lookFromSave, lookKey } from "../data/gearLook";
import { DEFAULT_HERO } from "../data/heroes";
import { DEFAULT_STAGE, TUTORIAL_STAGE, isTutorialStage, stageById } from "../data/stages";
import { markTutorialDone, tutorialDone } from "../ui/tutorial/store";
import type { StageConfig } from "../data/stages";
import { InputMixer } from "../input/inputMixer";
import { KeyboardMouseSource } from "../input/keyboardMouse";
import type { InputContext } from "../input/types";
import { Renderer } from "../render/renderer";
import { SimEventBus } from "../sim/core/events";
import { FixedStepClock } from "../sim/core/fixedStep";
import { emptyCommand, sanitizeCommand } from "../sim/core/input";
import type { InputCommand, PlayerId } from "../sim/core/input";
import type { PlayerEntity } from "../sim/core/entity";
import { fillAimContext, predictAttackTarget, type AimContext } from "../sim/player/actions";
import {
  restartRun,
  restartTrial,
  setupTrial,
  worldOptionsFor,
  worldOptionsForStage,
} from "../sim/core/scenario";
import { World } from "../sim/core/world";
import { clearHazards } from "../sim/run/hazards";
import type { MetaApi, RunLoot } from "../meta/types";
import { registerStrings, setLang, t } from "../ui/i18n";

registerStrings("vi", { "loading.text": "Đang vào Vực" });
registerStrings("en", { "loading.text": "Entering the Abyss" });
import { createAudio } from "../audio";
import type { AudioModule } from "../audio";
import { TouchSource } from "../input/touch";
import { createHud } from "../ui";
import { setTouchScale } from "../ui/skillDock";
import { createFx } from "../vfx";
import { setWarnColor } from "../vfx/warnColor";
import { AutoPlayController } from "./autoPlay";
import { BossIntro } from "./bossIntro";
import { CoopDriver } from "./coopDriver";
import { AutoQualityGovernor, autoStartTier, autoTargetFps, ladderIndexOf } from "../render/autoQuality";
import { FrameLimiter } from "./frameRate";
import { bindCombatHaptics } from "./combatHaptics";
import { bindCameraKicks } from "./cameraKick";
import { lookAheadTarget, screenOffset, type ScreenOffset } from "./lookAhead";
import { isTouchMode } from "../ui/touchMode";
import { runsInBackground } from "../pwa/device";
import { KillCam, bindKillMoments } from "./killCam";
import { flashScreen, reducedMotion } from "../ui/juice";
import { CAMERA_MOTION, resolveCameraMotion } from "../render/cameraMotion";
import { setHapticsEnabled } from "../input/haptics";
import { deviceHints, loadAutoLevel, saveAutoLevel } from "./deviceHints";
import type { AppMode, AppState, PresentationContext, PresentationModule } from "./context";

export const LOCAL_PLAYER: PlayerId = 0;

const CAMP_HALF_SIZE = 8;
const BG_TICK_MS = 50;
const BG_STALL_MS = 250;
const BG_MAX_CATCHUP = 1.5;

export interface GameOptions {
  seed?: number;
  arena?: ArenaConfig;
  stage?: StageConfig;
  trial?: boolean;
  meta: MetaApi;
  skipCamp?: boolean;
}

export class Game {
  readonly world: World;
  readonly bus = new SimEventBus();
  readonly renderer: Renderer;
  readonly input = new InputMixer();
  readonly clock = new FixedStepClock();
  readonly seed: number;
  private readonly commands = new Map<PlayerId, InputCommand>();
  private readonly localCommand: InputCommand = emptyCommand();
  private readonly inputCtx: InputContext;
  private readonly detach: () => void;
  private readonly arena: ArenaConfig;
  private readonly modules: PresentationModule[] = [];
  readonly audio: AudioModule;
  timeScale = 1;
  private paused = false;
  private readonly uiRoot: HTMLElement;
  private stage: StageConfig;
  readonly meta: MetaApi;
  private readonly skipCamp: boolean;
  private mode: AppMode = "loading";
  private lastLoot: RunLoot | null = null;
  private readonly modeListeners = new Set<(mode: AppMode) => void>();
  readonly app: AppState;
  readonly trial: boolean;
  private pendingChoice = 0;
  private starting = false;
  private depth = 0;
  private started = false;
  readonly coop: CoopDriver;
  readonly auto: AutoPlayController;
  private readonly bossIntro: BossIntro;
  private readonly killCam = new KillCam();
  private readonly canvas: HTMLCanvasElement;
  private readonly mouse: KeyboardMouseSource;
  private readonly pointerPx = { x: 0, y: 0 };
  private readonly pointerOff: ScreenOffset = { u: 0, v: 0 };
  private readonly lookOut = { x: 0, z: 0 };
  private readonly guideCmd: InputCommand = emptyCommand();
  private readonly guideAim: AimContext = { baseX: 0, baseZ: 1, explicit: false, moving: false, moveDirX: 0, moveDirZ: 0 };
  private readonly runInBackground = runsInBackground();
  private bgTimer = 0;
  private lastFrameAt = 0;
  private bgLast = 0;
  private bgRan = false;

  get localPlayer(): PlayerId {
    return this.coop.localPlayer;
  }

  constructor(canvas: HTMLCanvasElement, options: GameOptions) {
    const arena = options.arena ?? SANDBOX_ARENA;
    this.seed = options.seed ?? Math.floor(Math.random() * 0x7fffffff);
    this.stage = options.stage ?? DEFAULT_STAGE;
    this.trial = options.trial === true;
    this.meta = options.meta;
    setLang(this.meta.data.settings.lang);
    this.skipCamp = options.skipCamp === true;
    const self = this;
    this.app = {
      get mode() {
        return self.mode;
      },
      get stageId() {
        return self.mode === "loading" ? "" : self.stage.id;
      },
      get lastLoot() {
        return self.lastLoot;
      },
      get gfx() {
        return self.autoQuality ? self.autoQuality.level : null;
      },
      onMode: (fn) => {
        this.modeListeners.add(fn);
        return () => this.modeListeners.delete(fn);
      },
    };
    this.world = new World(
      this.trial ? worldOptionsFor(arena, this.seed) : worldOptionsForStage(this.stage, this.seed),
    );
    this.renderer = new Renderer(canvas, this.world, arena);
    this.detach = this.renderer.attach(this.bus);

    this.arena = arena;
    const uiRoot = document.getElementById("ui-root");
    if (!uiRoot) throw new Error("Không tìm thấy #ui-root");
    this.coop = new CoopDriver({
      world: this.world,
      bus: this.bus,
      meta: this.meta,
      get mode() {
        return self.mode;
      },
      get started() {
        return self.started;
      },
      prepareStage: (stageId) => this.renderer.prepareStage(stageId),
      enterCamp: () => this.enterCamp(),
      enterMirror: (stageId) => this.enterMirror(stageId),
      flushEvents: () => this.flushEvents(),
      simulate: (dt) => this.simulate(dt),
    });
    this.auto = new AutoPlayController(this.bus, (stageId) => !isTutorialStage(stageId) && (this.meta.stageRecord(stageId)?.clears ?? 0) > 0);
    this.bossIntro = new BossIntro(this.bus, this.world, this.renderer);
    const ctx: PresentationContext = {
      bus: this.bus,
      sim: this.world,
      view: this.renderer,
      get localPlayer() {
        return self.localPlayer;
      },
      coop: this.coop.session,
      uiRoot,
      canvas,
      actions: {
        chooseReward: (index) => {
          this.pendingChoice = index + 1;
        },
        restartRun: () => this.restart(),
        startRun: (stageId, depth) => this.startRun(stageId, depth),
        returnToCamp: () => this.enterCamp(),
        setPaused: (paused) => {
          this.paused = paused && !this.coop.active;
        },
        setSlowMo: (scale) => {
          this.world.enemyTimeScale = Number.isFinite(scale) && !this.coop.hosting ? Math.max(0.1, Math.min(1, scale)) : 1;
        },
      },
      meta: this.meta,
      app: this.app,
      auto: this.auto,
    };
    this.bus.on("runEnd", (e) => {
      if (this.trial) return;
      if (isTutorialStage(this.stage.id)) {
        if (e.victory) markTutorialDone();
        return;
      }
      this.lastLoot = this.meta.applyRunResult(this.stage.id, e.victory, e.stars, e.stats, this.world.run.state.depth);
    });
    this.meta.onChange(() => {
      this.applySettings();
      this.refreshCampLook();
    });
    const simRead = { getEntity: (id: number) => this.world.getEntity(id), getPlayerEntity: (pid: PlayerId) => this.world.getPlayerEntity(pid) };
    bindCombatHaptics(this.bus, simRead, () => this.localPlayer);
    bindCameraKicks(this.bus, simRead, () => this.localPlayer, (x, z, peak) => this.renderer.cameraRig.kick(x, z, peak));
    bindKillMoments(this.bus, (id) => this.world.getEntity(id), (kind) => {
      if (!this.killCam.trigger(kind)) return;
      this.audio.killMoment(kind);
      if (kind === "boss") flashScreen("#fff2ee", 0.28, 420);
    });
    this.bus.on("runStart", () => this.killCam.reset());
    this.bus.on("roomEnter", () => {
      this.killCam.reset();
      this.autoQuality?.hold();
      this.enterHero();
    });
    this.audio = createAudio(ctx);
    this.modules.push(createFx(ctx), this.audio, createHud(ctx, { onRestart: () => this.restart(), mainMenu: true }));

    this.uiRoot = uiRoot;

    this.motionQuery?.addEventListener("change", this.onMotionQuery);
    this.canvas = canvas;
    this.mouse = new KeyboardMouseSource(canvas);
    this.input.add(this.mouse);
    this.input.add(new TouchSource(uiRoot), 1);
    const unlock = (): void => this.audio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    const renderer = this.renderer;
    this.inputCtx = {
      cameraForwardX: 0,
      cameraForwardZ: 1,
      aimOrigin: null,
      projectToGround: (x, y) => renderer.projectToGround(x, y),
    };
  }

  start(): void {
    const engine = this.renderer.engine;
    engine.runRenderLoop(() => {
      this.lastFrameAt = performance.now();
      const dt = this.limiter.tick(engine.getDeltaTime());
      if (dt < 0) return;
      if (this.bgRan) {
        this.bgRan = false;
        this.frame(0);
        return;
      }
      this.frame(dt);
      this.tickAutoQuality(dt * 1000);
    });
    this.lastFrameAt = this.bgLast = performance.now();
    if (this.runInBackground) this.bgTimer = window.setInterval(() => this.backgroundTick(), BG_TICK_MS);

    const loading = document.createElement("div");
    loading.className = "nst-loading";
    const moon = document.createElement("div");
    moon.className = "nst-loading-moon";
    const text = document.createElement("div");
    text.className = "nst-loading-text";
    text.textContent = t("loading.text");
    loading.append(moon, text);
    this.uiRoot.appendChild(loading);
    void this.renderer.ready.then(() => {
      this.applySettings();
      this.started = true;
      if (this.trial) {
        setupTrial(this.world, this.arena, [{ playerId: LOCAL_PLAYER, heroId: DEFAULT_HERO, look: lookFromSave(this.meta.data) }]);
        this.bus.dispatch(this.world.drainEvents());
        this.enterHero();
        this.setMode("run");
      } else if (this.skipCamp) {
        this.startRun(this.stage.id);
      } else if (this.meta.data.runs === 0 && !tutorialDone()) {
        this.startRun(TUTORIAL_STAGE.id);
      } else {
        this.enterCamp();
      }
      loading.classList.add("done");
      window.setTimeout(() => loading.remove(), 500);
    });
  }

  private enterHero(): void {
    const local = this.world.getPlayerEntity(this.localPlayer);
    this.renderer.setFollowTarget(local ? local.id : null);
    for (const e of this.world.entities()) {
      if (e.kind === "player" && e !== local && e.action !== "dead") this.renderer.playHeroDrop(e.id);
    }
    if (!local) return;
    const id = local.id;
    this.renderer.playHeroDrop(id, () => {
      const p = this.world.getEntity(id);
      if (!p) return;
      this.renderer.addTrauma(0.5);
      this.bus.dispatch([
        {
          type: "swing",
          tick: this.world.tick,
          id,
          moveId: "atk4",
          hitIndex: 0,
          x: p.x,
          z: p.z,
          dirX: p.fx,
          dirZ: p.fz,
          shape: { kind: "circle", radius: 3.2, forward: 0 },
          ticks: 8,
        },
      ]);
    });
  }

  frame(dtSeconds: number): void {
    const coop = this.coop;
    this.killCam.update(dtSeconds);
    this.renderer.cameraRig.setZoomPunch(this.killCam.zoom);
    this.updateLookAhead();
    this.updateAimGuide();
    if (coop.mirroring) {
      const steps = this.clock.advance(dtSeconds);
      if (steps > 0) {
        this.sampleLocalInput();
        coop.queueCommands(this.localCommand, steps);
      }
      coop.mirror.advance(dtSeconds);
      for (const m of this.modules) m.update(dtSeconds);
      this.bossIntro.update(dtSeconds);
      this.renderer.renderFrame(coop.mirror.alpha, dtSeconds);
      return;
    }
    this.simulate(dtSeconds);
    for (const m of this.modules) m.update(dtSeconds);
    if (!this.paused || this.coop.hosting) this.bossIntro.update(dtSeconds);
    this.renderer.renderFrame(this.clock.alpha, dtSeconds);
  }

  private backgroundTick(): void {
    const now = performance.now();
    const coop = this.coop;
    if (now - this.lastFrameAt < BG_STALL_MS || coop.hosting || coop.mirroring) {
      this.bgLast = Math.max(this.lastFrameAt, now - BG_STALL_MS);
      return;
    }
    let dt = Math.min((now - this.bgLast) / 1000, BG_MAX_CATCHUP);
    this.bgLast = now;
    if (dt <= 0) return;
    this.bgRan = true;
    const total = dt;
    const chunk = this.clock.maxStepsPerFrame * this.clock.stepSeconds;
    while (dt > 0) {
      const d = Math.min(dt, chunk);
      dt -= d;
      this.killCam.update(d);
      this.simulate(d);
    }
    for (const m of this.modules) m.update(total);
    if (!this.paused) this.bossIntro.update(total);
  }

  private simulate(dtSeconds: number): void {
    const hosting = this.coop.hosting;
    const scale = hosting ? 1 : this.timeScale * this.killCam.timeScale;
    const steps = this.started && (!this.paused || hosting) ? this.clock.advance(dtSeconds * scale) : 0;
    if (steps > 0) {
      this.sampleLocalInput();
      for (let i = 0; i < steps; i++) {
        if (hosting) this.coop.session.sync.fillCommands(this.commands);
        this.world.step(this.commands);
        this.flushEvents();
        this.localCommand.choice = 0;
      }
    }
    if (hosting) this.coop.session.sync.flush(this.world);
  }

  private flushEvents(): void {
    const ev = this.world.drainEvents();
    if (ev.length === 0) return;
    this.bus.dispatch(ev);
    this.coop.session.sync.queueEvents(ev);
  }

  restart(): void {
    this.pendingChoice = 0;
    if (this.trial) {
      restartTrial(this.world, this.arena, [{ playerId: LOCAL_PLAYER, heroId: DEFAULT_HERO }]);
      this.bus.dispatch(this.world.drainEvents());
      this.enterHero();
      return;
    }
    this.startRun(this.stage.id, this.depth);
  }

  startRun(stageId: string, depth = 0): void {
    const stage = stageById(stageId);
    if (!stage || this.trial || !this.started) return;
    if (this.starting) return;
    const want = normDepth(depth);
    this.depth = want <= this.meta.depthUnlocked(stageId) ? want : 0;
    const session = this.coop.session;
    if (this.coop.isClient) {
      session.notice("coop.notice.waitHost");
      return;
    }
    this.starting = true;
    const begin = () => {
      this.starting = false;
      this.beginRun(stage);
    };
    const local = this.renderer.prepareStage(stageId).catch(() => {});
    if (session.hasPeers) void Promise.all([local, session.hostPrepare(stageId)]).then(begin, begin);
    else void local.then(begin, begin);
  }

  private beginRun(stage: StageConfig): void {
    this.stage = stage;
    this.pendingChoice = 0;
    this.lastLoot = null;
    if (this.mode === "camp") this.renderer.leaveCamp();
    this.setMode("run");
    const session = this.coop.session;
    const coop = session.hasPeers;
    if (coop) session.hostBegin(stage.id);
    const look = lookFromSave(this.meta.data);
    const slots = coop
      ? session.slots(this.meta.bonus(), look).map((s) => ({ playerId: s.playerId, heroId: DEFAULT_HERO, bonus: s.bonus, look: s.look }))
      : [{ playerId: LOCAL_PLAYER, heroId: DEFAULT_HERO, bonus: this.meta.bonus(), look }];
    restartRun(this.world, stage, slots, this.depth);
    this.flushEvents();
    if (coop) session.sync.flush(this.world, true);
  }

  private enterMirror(stageId: string): void {
    this.stage = stageById(stageId) ?? this.stage;
    this.pendingChoice = 0;
    this.lastLoot = null;
    this.starting = false;
    const ids: number[] = [];
    for (const e of this.world.entities()) ids.push(e.id);
    for (const id of ids) this.world.despawn(id, "removed");
    clearHazards(this.world);
    this.world.run.reset();
    this.bus.dispatch(this.world.drainEvents());
    if (this.mode === "camp") this.renderer.leaveCamp();
    this.clock.reset();
    this.setMode("run");
  }

  enterCamp(): void {
    if (this.trial || !this.started) return;
    const phase = this.world.run.state.phase;
    this.coop.onEnterCamp(this.coop.mirroring && phase !== "victory" && phase !== "defeat");
    this.coop.mirroring = false;
    this.pendingChoice = 0;
    const ids: number[] = [];
    for (const e of this.world.entities()) ids.push(e.id);
    for (const id of ids) this.world.despawn(id, "removed");
    clearHazards(this.world);
    this.world.run.reset();
    this.world.arenaHalfSize = CAMP_HALF_SIZE;
    const hero = this.world.spawnPlayer(this.localPlayer, DEFAULT_HERO, 0, 0);
    hero.look = lookFromSave(this.meta.data);
    hero.fx = hero.prevFx = 0;
    hero.fz = hero.prevFz = -1;
    this.bus.dispatch(this.world.drainEvents());
    this.renderer.enterCamp();
    this.renderer.setFollowTarget(hero.id);
    this.setMode("camp");
    void this.meta.flush();
  }

  private refreshCampLook(): void {
    if (this.mode !== "camp") return;
    const hero = this.world.getPlayerEntity(this.localPlayer);
    if (!hero) return;
    const look = lookFromSave(this.meta.data);
    if (lookKey(look) !== lookKey(hero.look)) hero.look = look;
  }

  private setMode(mode: AppMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.paused = false;
    this.world.enemyTimeScale = 1;
    this.autoQuality?.hold();
    for (const fn of Array.from(this.modeListeners)) fn(mode);
  }

  private applySettings(): void {
    const st = this.meta.data.settings;
    setTouchScale(st.touchScale);
    setHapticsEnabled(st.vibration);
    setWarnColor(st.warnColor);
    this.renderer.setBrightness(st.brightness);
    if (st.sfxVolume !== this.appliedVolume) {
      this.appliedVolume = st.sfxVolume;
      this.audio.setVolume(st.sfxVolume);
    }
    this.limiter.cap = st.fpsCap;
    if (st.quality !== this.appliedQuality) {
      this.appliedQuality = st.quality;
      if (st.quality === "auto") {
        this.startAutoQuality();
      } else {
        this.autoQuality = null;
        this.renderer.setResolutionScale(1);
        this.renderer.setQuality(st.quality);
      }
    }
    setLang(st.lang);
    this.applyCameraMotion();
  }

  private applyCameraMotion(): void {
    const level = resolveCameraMotion(this.meta.data.settings.cameraMotion, reducedMotion());
    this.renderer.cameraRig.setMotion(CAMERA_MOTION[level]);
  }

  private readonly motionQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  private readonly onMotionQuery = (): void => this.applyCameraMotion();
  private appliedVolume = -1;
  private readonly limiter = new FrameLimiter();
  private appliedQuality = "";
  private autoQuality: AutoQualityGovernor | null = null;

  private startAutoQuality(): void {
    const ceiling = ladderIndexOf(autoStartTier(deviceHints(this.renderer.gpuName())));
    this.autoQuality = new AutoQualityGovernor(loadAutoLevel() ?? ceiling, ceiling);
    this.applyAutoLevel();
  }

  private applyAutoLevel(): void {
    const gov = this.autoQuality;
    if (!gov) return;
    const l = gov.level;
    if (this.renderer.getQuality() !== l.tier) this.renderer.setQuality(l.tier);
    this.renderer.setResolutionScale(l.scale);
    saveAutoLevel(gov.index);
  }

  private tickAutoQuality(dtMs: number): void {
    const gov = this.autoQuality;
    if (!gov) return;
    if (!this.started || document.visibilityState === "hidden") {
      gov.hold();
      return;
    }
    if (gov.sample(dtMs, autoTargetFps(this.limiter.cap)) !== null) this.applyAutoLevel();
  }

  dispose(): void {
    this.renderer.engine.stopRenderLoop();
    window.clearInterval(this.bgTimer);
    this.motionQuery?.removeEventListener("change", this.onMotionQuery);
    this.coop.dispose();
    this.auto.dispose();
    this.bossIntro.dispose();
    this.input.dispose();
    for (const m of this.modules) m.dispose();
    this.detach();
    this.bus.clear();
    this.renderer.dispose();
  }

  private combatPlayer(): PlayerEntity | null {
    const p = this.world.getPlayerEntity(this.localPlayer);
    const phase = this.world.run.state.phase;
    const fighting = phase !== "reward" && phase !== "victory" && phase !== "defeat";
    if (this.mode === "run" && p && p.action !== "dead" && fighting && !this.bossIntro.lockInput) return p;
    return null;
  }

  private updateAimGuide(): void {
    if (this.paused) return;
    const p = this.combatPlayer();
    if (!p) {
      this.renderer.setAimGuide(false, 0, 0, -1);
      return;
    }
    const aim = this.guideAim;
    fillAimContext(aim, sanitizeCommand(this.localCommand, this.guideCmd), p);
    const target = predictAttackTarget(this.world, p, aim);
    const arrow = aim.explicit && !isTouchMode() && this.mouse.pointerAt(this.pointerPx);
    this.renderer.setAimGuide(arrow, aim.baseX, aim.baseZ, target ? target.id : -1);
  }

  private updateLookAhead(): void {
    if (this.paused) return;
    const out = this.lookOut;
    out.x = 0;
    out.z = 0;
    const p = this.combatPlayer();
    if (p) {
      const fwd = this.renderer.cameraRig.forwardXZ();
      const usePointer = !isTouchMode()
        && this.mouse.pointerAt(this.pointerPx)
        && screenOffset(this.pointerPx.x, this.pointerPx.y, this.canvas.getBoundingClientRect(), this.pointerOff);
      lookAheadTarget(usePointer ? this.pointerOff : null, p, fwd.x, fwd.z, out);
    }
    this.renderer.cameraRig.setLookAhead(out.x, out.z);
  }

  private sampleLocalInput(): void {
    const fwd = this.renderer.cameraRig.forwardXZ();
    const ctx = this.inputCtx;
    ctx.cameraForwardX = fwd.x;
    ctx.cameraForwardZ = fwd.z;
    const local = this.world.getPlayerEntity(this.localPlayer);
    ctx.aimOrigin = local ? this.renderer.getDisplayPosition(local.id) : null;
    const cmd = this.input.sample(ctx, this.localCommand);
    if (this.mode === "camp" || this.bossIntro.lockInput) {
      cmd.moveX = 0;
      cmd.moveZ = 0;
      cmd.aimX = 0;
      cmd.aimZ = 0;
      cmd.buttons = 0;
    } else if (local) {
      this.auto.apply(cmd, this.world, this.localPlayer, performance.now());
    }
    if (this.pendingChoice !== 0 || !this.auto.on || this.mode === "camp") cmd.choice = this.pendingChoice;
    this.pendingChoice = 0;
    this.commands.set(this.localPlayer, cmd);
  }
}
