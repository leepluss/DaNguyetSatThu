import { Ray } from "@babylonjs/core/Culling/ray";
import { Engine } from "@babylonjs/core/Engines/engine";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Scene } from "@babylonjs/core/scene";
import type { ArenaConfig } from "../data/arenas";
import { chapterOfStage, type ChapterTheme } from "../data/chapters";
import { CODEX_ENEMIES } from "../data/codex";
import type { GearView, SimView, ViewApi } from "../game/context";
import type { EntityId, PlayerEntity } from "../sim/core/entity";
import type { RoomKind } from "../data/stages";
import type { SimEventBus } from "../sim/core/events";
import { ArenaStage, CLEAR_COLOR, type ArenaStats, type RoomLook } from "./arena/arena";
import { CAMP_SHADOW_EXTENT, CampScene } from "./camp/campScene";
import { CAMP_FRAMING, CameraRig } from "./cameraRig";
import { EnemyAssets } from "./enemies/enemyAssets";
import { EntityViews } from "./entityViews";
import { FrozenMaterialRefresher } from "./frozenMaterials";
import { FireKit } from "./fx/fireKit";
import { HeroTemplate } from "./hero/heroAsset";
import { setHeroRestStance } from "./hero/heroAnimator";
import { registerGltfLoader } from "./loaders";
import { Markers } from "./markers";
import { ReachRing } from "./reachRing";
import { AimGuide, type AimGuideInput, type GuideTarget } from "./aimGuide";
import { EclipseRing } from "./eclipseRing";
import { applyImageGrade, setUserBrightness } from "./brightness";
import { boxSize, forgetBox, type BoxSize } from "./boxSize";
import { OutlineManager, parseOutlineMode, type OutlineMode } from "./outline/outline";
import { PlaceholderKit } from "./placeholders";
import { QUALITY_PRESETS, coarsePointerOnly, hardwareScalingFor, parseQuality, type Quality } from "./quality";
import { DEFAULT_SHADOW, ShadowManager, parseShadowMode, type ShadowMode } from "./shadows";

export type { OutlineMode } from "./outline/outline";
export type { Quality } from "./quality";

function shadowExtent(halfSize: number): number {
  return halfSize * 1.45;
}

export const DEFAULT_OUTLINE: OutlineMode = "hull";

export class Renderer implements ViewApi {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly cameraRig: CameraRig;
  readonly views: EntityViews;
  readonly outline: OutlineManager;
  readonly shadows: ShadowManager;
  readonly enemyAssets: EnemyAssets;
  readonly ready: Promise<void>;
  private readonly arena: ArenaStage;
  private readonly markers: Markers;
  private readonly reachRing: ReachRing;
  private readonly aimGuide: AimGuide;
  private readonly aimInput: AimGuideInput = { arrow: false, dirX: 0, dirZ: 1, targetId: -1 };
  private readonly aimTarget: GuideTarget = { id: -1, x: 0, z: 0, radius: 0 };
  private readonly aimPlayer = { x: 0, z: 0 };
  private readonly eclipseRing: EclipseRing;
  private readonly kit: PlaceholderKit;
  private readonly canvas: HTMLCanvasElement;
  private readonly box: BoxSize;
  private readonly ray = new Ray(Vector3.Zero(), Vector3.Forward(), 1);
  private readonly tmp = new Vector3();
  private followId: EntityId | null = null;
  private instrumentation: SceneInstrumentation | null = null;
  private disposed = false;
  private readonly onResize = (): void => this.engine.resize();
  private camp: CampScene | null = null;
  private quality: Quality | null = null;
  private readonly urlShadow: ShadowMode | null;
  private readonly urlOutline: OutlineMode | null;
  private readonly frozen: FrozenMaterialRefresher;
  private readonly fire: FireKit;
  private cover: HTMLDivElement | null = null;
  private coverTimer = 0;

  private readonly sim: SimView;

  constructor(canvas: HTMLCanvasElement, sim: SimView, arena: ArenaConfig) {
    this.sim = sim;
    registerGltfLoader();

    this.canvas = canvas;
    this.box = boxSize(canvas);
    this.engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false }, true);
    this.scene = new Scene(this.engine);
    this.scene.clearColor = CLEAR_COLOR.clone();
    this.scene.ambientColor.set(0, 0, 0);
    this.scene.skipPointerMovePicking = true;
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.024;
    this.scene.fogColor.set(CLEAR_COLOR.r, CLEAR_COLOR.g, CLEAR_COLOR.b);
    applyImageGrade(this.scene);

    this.cameraRig = new CameraRig(this.scene);
    this.fire = new FireKit(this.scene);
    this.arena = new ArenaStage(this.scene, { halfSize: arena.halfSize, variant: 0, kind: "normal" }, this.fire);

    const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
    this.urlShadow = parseShadowMode(params.get("shadow"));
    this.urlOutline = parseOutlineMode(params.get("outline"));
    this.frozen = new FrozenMaterialRefresher(this.scene);
    this.outline = new OutlineManager(this.scene, this.cameraRig.camera, this.urlOutline ?? DEFAULT_OUTLINE);
    this.markers = new Markers(this.scene);
    this.reachRing = new ReachRing(this.scene);
    this.aimGuide = new AimGuide(this.scene);
    this.eclipseRing = new EclipseRing(this.scene);
    this.shadows = new ShadowManager(
      this.arena.sun,
      this.arena.shadowReceivers,
      this.markers,
      this.urlShadow ?? DEFAULT_SHADOW,
      shadowExtent(arena.halfSize),
    );
    this.kit = new PlaceholderKit(this.scene, this.outline);
    this.enemyAssets = new EnemyAssets(this.scene, undefined, true);
    this.views = new EntityViews(sim, {
      scene: this.scene,
      outline: this.outline,
      markers: this.markers,
      shadows: this.shadows,
      kit: this.kit,
      enemies: this.enemyAssets,
    });

    this.ready = HeroTemplate.load(this.scene).then(
      (t) => {
        if (!this.disposed) this.views.setHeroTemplate(t);
      },
      (err: unknown) => console.error("[render] Không nạp được model hero, giữ hình tạm.", err),
    );
    void this.ready.then(() => {
      if (!this.disposed) this.arena.wake();
    });
    this.arena.onLoading((on) => this.setCover(on));

    window.addEventListener("resize", this.onResize);
    const q = parseQuality(params.get("quality"));
    if (q) this.setQuality(q);
  }

  enterCamp(): void {
    setHeroRestStance(true);
    this.views.clearCorpses();
    this.views.cancelHeroDrops();
    if (!this.camp) {
      this.arena.setHidden(true);
      this.camp = new CampScene(this.scene, this.arena, this.fire, this.decorOn());
      this.shadows.addReceiver(this.camp.ground);
      this.shadows.setExtent(CAMP_SHADOW_EXTENT);
      this.cameraRig.setFraming(CAMP_FRAMING);
      this.frozen.refresh();
    }
    this.views.snapToSim();
    if (this.followId !== null) {
      const p = this.views.displayPosition(this.followId);
      if (p) this.cameraRig.snapTo(p.x, p.z);
    }
  }

  leaveCamp(): void {
    setHeroRestStance(false);
    const camp = this.camp;
    if (!camp) return;
    this.camp = null;
    this.shadows.removeReceiver(camp.ground);
    camp.dispose();
    this.arena.setHidden(false);
    this.shadows.setExtent(shadowExtent(this.arena.look?.halfSize ?? 13));
    this.cameraRig.setFraming(null);
    this.frozen.refresh();
  }

  get inCamp(): boolean {
    return this.camp !== null;
  }

  setQuality(q: Quality): void {
    const p = QUALITY_PRESETS[q];
    this.quality = q;
    this.shadows.setMode(this.urlShadow ?? p.shadow, false);
    this.outline.setMode(this.urlOutline ?? p.outline);
    this.applyScaling();
    this.camp?.setDecor(p.decor);
    this.fire.setFullLayers(p.decor);
    this.arena.setDetail(p.decor);
  }

  getQuality(): Quality | null {
    return this.quality;
  }

  setBrightness(level: number): void {
    if (level === this.brightness) return;
    this.brightness = level;
    setUserBrightness(this.scene, level);
    this.frozen.refresh();
  }
  private brightness = 1;

  setResolutionScale(scale: number): void {
    const s = scale > 0 && scale < 1 ? scale : 1;
    if (s === this.resScale) return;
    this.resScale = s;
    this.applyScaling();
  }

  gpuName(): string {
    try {
      return this.engine.getGlInfo().renderer ?? "";
    } catch {
      return "";
    }
  }

  private applyScaling(): void {
    if (!this.quality) return;
    const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    this.engine.setHardwareScalingLevel(hardwareScalingFor(this.quality, dpr, this.resScale, coarsePointerOnly()));
  }
  private resScale = 1;

  private decorOn(): boolean {
    return this.quality ? QUALITY_PRESETS[this.quality].decor : true;
  }

  attach(bus: SimEventBus): () => void {
    const offs = [
      this.views.attach(bus),
      bus.on("runStart", (e) => void this.prepareStage(e.stageId)),
      bus.on("spawn", (e) => {
        if (e.kind !== "enemy") return;
        const ent = this.sim.getEntity(e.id);
        if (ent && ent.kind === "enemy" && this.enemyAssets.missing(ent.archetype)) this.loadEnemies([ent.archetype]);
      }),
      bus.on("roomEnter", (e) => this.setRoom(e.halfSize, e.variant, e.kind)),
      bus.on("doorOpen", (e) => this.openDoor(e.x, e.z)),
    ];
    return () => {
      for (const off of offs) off();
    };
  }

  setRoom(halfSize: number, variant: number, kind: RoomKind = "normal"): void {
    if (this.camp) this.leaveCamp();
    this.arena.build({ halfSize, variant, kind });
    this.shadows.setExtent(shadowExtent(halfSize));
    this.views.clearCorpses();
    this.views.snapToSim();
    if (this.followId !== null) {
      const p = this.views.displayPosition(this.followId);
      if (p) this.cameraRig.snapTo(p.x, p.z);
    }
  }

  setTheme(theme: ChapterTheme): Promise<void> {
    return this.arena.setTheme(theme);
  }

  prepareStage(stageId: string): Promise<void> {
    const chapter = chapterOfStage(stageId)?.id ?? 1;
    const archetypes = CODEX_ENEMIES.filter((c) => c.chapter === chapter).map((c) => c.id);
    return Promise.all([this.setTheme(themeOfStage(stageId)), this.loadEnemies(archetypes)]).then(() => undefined);
  }

  loadEnemies(archetypes: string[]): Promise<void> {
    return this.enemyAssets.ensure(archetypes).then(() => {
      if (!this.disposed) this.views.refreshEnemyModels();
    });
  }

  get campScene(): CampScene | null {
    return this.camp;
  }

  getTheme(): ChapterTheme {
    return this.arena.currentTheme;
  }

  arenaStats(): ArenaStats {
    return this.arena.stats();
  }

  getRoom(): RoomLook | null {
    return this.arena.look;
  }

  openDoor(x: number, z: number): void {
    this.arena.openDoor(x, z);
  }

  playHeroDrop(id: EntityId, onLand?: () => void): void {
    if (this.camp) return;
    this.views.playHeroDrop(id, onLand);
  }

  setShadowMode(mode: ShadowMode): void {
    this.shadows.setMode(mode, false);
  }

  getShadowMode(): ShadowMode {
    return this.shadows.getMode();
  }

  setOutlineMode(mode: OutlineMode): void {
    this.outline.setMode(mode);
  }

  getOutlineMode(): OutlineMode {
    return this.outline.getMode();
  }

  setFollowTarget(id: EntityId | null, snap = true): void {
    this.followId = id;
    if (snap && id !== null) {
      const p = this.views.displayPosition(id);
      if (p) this.cameraRig.snapTo(p.x, p.z);
    }
  }

  getDisplayPosition(id: EntityId): { x: number; z: number } | null {
    return this.views.displayPosition(id);
  }

  worldToScreen(x: number, y: number, z: number, out: { x: number; y: number }): boolean {
    const m = this.scene.getTransformMatrix();
    const p = this.tmp;
    p.set(x, y, z);
    const w = x * m.m[3]! + y * m.m[7]! + z * m.m[11]! + m.m[15]!;
    if (w <= 1e-6) return false;
    Vector3.TransformCoordinatesToRef(p, m, p);
    const box = this.box;
    out.x = (p.x * 0.5 + 0.5) * box.w;
    out.y = (0.5 - p.y * 0.5) * box.h;
    return true;
  }

  addTrauma(amount: number): void {
    this.cameraRig.addTrauma(amount);
  }

  getGear(id: EntityId): GearView | null {
    return this.views.gear(id);
  }

  projectToGround(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    this.scene.createPickingRayToRef(clientX - rect.left, clientY - rect.top, null, this.ray, this.cameraRig.camera);
    const o = this.ray.origin;
    const d = this.ray.direction;
    if (d.y > -1e-6) return null;
    const t = -o.y / d.y;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  renderFrame(alpha: number, dtSeconds: number): void {
    const dt = Math.min(0.1, Math.max(0, dtSeconds));
    this.views.sync(alpha, dt);
    let shown: PlayerEntity | null = null;
    let rx = 0;
    let rz = 0;
    if (this.followId !== null) {
      const p = this.views.displayPosition(this.followId);
      if (p) {
        this.cameraRig.follow(p.x, p.z, dt);
        const e = this.sim.getEntity(this.followId);
        if (e?.kind === "player" && !this.camp && !this.views.isAirborne(this.followId)) {
          shown = e;
          rx = p.x;
          rz = p.z;
        }
      }
    }
    this.reachRing.update(shown, rx, rz, this.sim.entities(), dt);
    this.eclipseRing.update(shown, rx, rz, this.sim.entities(), dt);
    this.updateAimGuide(shown, rx, rz, dt);
    this.cameraRig.update(dt);
    this.fire.update(dt);
    if (this.camp) this.camp.update(dt);
    else this.arena.update(dt, this.followId !== null ? this.views.displayPosition(this.followId) : null);
    this.scene.render();
    this.frozen.tick();
  }

  setAimGuide(arrow: boolean, dirX: number, dirZ: number, targetId: EntityId | -1): void {
    const g = this.aimInput;
    g.arrow = arrow;
    g.dirX = dirX;
    g.dirZ = dirZ;
    g.targetId = targetId;
  }

  private updateAimGuide(shown: PlayerEntity | null, x: number, z: number, dt: number): void {
    const g = this.aimInput;
    let target: GuideTarget | null = null;
    if (shown && g.targetId >= 0) {
      const e = this.sim.getEntity(g.targetId);
      const dp = e && e.kind === "enemy" ? this.views.displayPosition(g.targetId) : null;
      if (e && dp) {
        const t = this.aimTarget;
        t.id = e.id;
        t.x = dp.x;
        t.z = dp.z;
        t.radius = e.radius;
        target = t;
      }
    }
    this.aimPlayer.x = x;
    this.aimPlayer.z = z;
    this.aimGuide.update(shown ? this.aimPlayer : null, g, target, dt);
  }

  stats(): { drawCalls: number; frameMs: number; activeMeshes: number; views: number; corpses: number; fps: number } {
    this.instrumentation ??= new SceneInstrumentation(this.scene);
    this.instrumentation.captureFrameTime = true;
    return {
      drawCalls: this.instrumentation.drawCallsCounter.current,
      activeMeshes: this.scene.getActiveMeshes().length,
      views: this.views.size,
      corpses: this.views.corpseCount,
      frameMs: +this.instrumentation.frameTimeCounter.average.toFixed(2),
      fps: Math.round(this.engine.getFps()),
    };
  }

  private setCover(on: boolean): void {
    if (typeof document === "undefined" || this.disposed) return;
    window.clearTimeout(this.coverTimer);
    if (on) {
      if (!this.cover) {
        const d = document.createElement("div");
        d.style.cssText = "position:fixed;inset:0;background:#05070a;opacity:0;pointer-events:none;transition:opacity 0.25s ease;z-index:5";
        this.cover = d;
      }
      const host = this.canvas.parentElement ?? document.body;
      if (this.cover.parentElement !== host) this.canvas.insertAdjacentElement("afterend", this.cover);
      this.cover.style.transition = "none";
      this.cover.style.opacity = "1";
      return;
    }
    const c = this.cover;
    if (!c) return;
    this.coverTimer = window.setTimeout(() => {
      c.style.transition = "opacity 0.35s ease";
      c.style.opacity = "0";
    }, 180);
  }

  dispose(): void {
    this.disposed = true;
    window.clearTimeout(this.coverTimer);
    this.cover?.remove();
    this.instrumentation?.dispose();
    window.removeEventListener("resize", this.onResize);
    forgetBox(this.canvas);
    this.views.clear();
    this.camp?.dispose();
    this.camp = null;
    this.kit.dispose();
    this.markers.dispose();
    this.reachRing.dispose();
    this.aimGuide.dispose();
    this.eclipseRing.dispose();
    this.outline.dispose();
    this.arena.dispose();
    this.fire.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }
}

export function themeOfStage(stageId: string): ChapterTheme {
  return chapterOfStage(stageId)?.theme ?? "forest";
}
