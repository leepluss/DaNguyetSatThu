import "./fonts";
import "./hud.css";
import type { AppMode, PresentationContext, PresentationModule } from "../game/context";
import { createCampShell } from "./camp";
import { createAutoButton } from "./autoButton";
import { createRunSettings } from "./camp/runSettings";
import { createCoopHud } from "./coop/coopHud";
import { createCoopNotices } from "./coop/notices";
import { onLangChange, t } from "./i18n";
import { ComboMeter } from "./combo";
import { DamageDirection } from "./damageDir";
import { FloatLayer } from "./floatLayer";
import { createKeyHints, renderKeyHints } from "./keyLabels";
import { onBindingsChange } from "../input/bindings";
import { LastHit, fellHtml } from "./lastHit";
import type { FellBy } from "./lastHit";
import { Banner, EclipseTimer, HurtVignette, LowHealthEdge, Modal } from "./overlays";
import { createPerfStats } from "./perfStats";
import { createRunHud } from "./runHud";
import { acquireSkillDock, releaseSkillDock } from "./skillDock";
import { StatusPanel } from "./statusPanel";
import { createTutorial } from "./tutorial";

export interface HudCallbacks {
  onRestart(): void;
  mainMenu?: boolean;
}

const DEATH_DELAY_SEC = 0.9;

const KEY_HINT_RUNS = 3;
const KEY_HINT_STORE = "nst.keyHintRuns";

function countHintRun(): number {
  try {
    const n = (Number(localStorage.getItem(KEY_HINT_STORE)) || 0) + 1;
    localStorage.setItem(KEY_HINT_STORE, String(n));
    return n;
  } catch {
    return 1;
  }
}

export function createHud(ctx: PresentationContext, cb: HudCallbacks): PresentationModule {
  const hud = document.createElement("div");
  hud.className = "nst-hud";
  ctx.uiRoot.appendChild(hud);

  const floats = new FloatLayer(ctx, hud);
  const vignette = new HurtVignette(hud);
  const lowEdge = new LowHealthEdge(hud);
  const dmgDir = new DamageDirection(ctx, hud);
  const safe = document.createElement("div");
  safe.className = "nst-safe";
  hud.appendChild(safe);
  const eclipse = new EclipseTimer(safe, hud);
  const status = new StatusPanel(safe);
  const combo = new ComboMeter(safe);
  const banner = new Banner(safe);
  const keys = createKeyHints(safe);
  const dock = acquireSkillDock(ctx.uiRoot);
  const lastHit = new LastHit(ctx);
  const run = createRunHud(ctx, hud, safe, banner, lastHit);
  const runSettings = createRunSettings(ctx, safe);
  const autoBtn = createAutoButton(ctx, safe);
  const tutorial = createTutorial(ctx, safe, dock);
  const camp = createCampShell(ctx, { menu: cb.mainMenu === true });
  const coopNotes = createCoopNotices(ctx);
  const coopHud = createCoopHud(ctx, hud, safe, coopNotes);
  const perf = createPerfStats(ctx);

  const applyMode = (mode: AppMode): void => {
    const cls = document.documentElement.classList;
    cls.toggle("nst-mode-camp", mode === "camp");
    cls.toggle("nst-mode-run", mode === "run");
    cls.toggle("nst-mode-loading", mode === "loading");
  };
  applyMode(ctx.app.mode);

  let deadFor = 0;
  let lastPlayerId = -1;
  let deathFell: FellBy | null = null;

  const closeTrialModals = (): void => {
    death.setVisible(false);
    clear.setVisible(false);
    deadFor = 0;
  };
  const restart = (): void => {
    closeTrialModals();
    cb.onRestart();
  };
  const death = new Modal(hud, "death", "modal.death.title", "modal.death.sub", "modal.retry", "modal.keyR", restart);
  const clear = new Modal(hud, "clear", "modal.clear.title", "modal.clear.sub", "modal.again", "modal.keyR", restart);

  const onKey = (e: KeyboardEvent): void => {
    if (!death.visible && !clear.visible) return;
    if (e.code === "KeyR" || e.code === "Enter") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) restart();
    }
  };
  window.addEventListener("keydown", onKey, { capture: true });

  const offs = [
    ctx.bus.on("runStart", () => {
      closeTrialModals();
      status.clearWave("");
      keys.classList.toggle("off", countHintRun() > KEY_HINT_RUNS);
    }),
    ctx.bus.on("roomEnter", (e) => {
      if (e.index > 0) keys.classList.add("off");
    }),
    ctx.bus.on("wave", (e) => {
      if (run.inRun()) return;
      status.setWave(e.index, e.total);
      clear.setVisible(false);
      const n = Math.min(e.index + 1, e.total);
      banner.show(t("hud.waveBanner", { n }), e.total > 0 ? t("run.banner.count", { n, total: e.total }) : "");
    }),
    ctx.bus.on("arenaClear", () => {
      if (run.inRun()) return;
      status.clearWave("hud.arenaClear");
      clear.setVisible(true);
    }),
    ctx.bus.on("combo", (e) => {
      const me = ctx.sim.getPlayerEntity(ctx.localPlayer);
      if (me && e.id === me.id) combo.onEvent(e.tier, e.dropped);
    }),
    ctx.bus.on("eclipse", (e) => {
      const me = ctx.sim.getPlayerEntity(ctx.localPlayer);
      if (me && e.id === me.id && e.active) banner.show(t("hud.eclipse"), t("hud.eclipseSub"), "eclipse", 2);
    }),
    ctx.app.onMode(applyMode),
    onLangChange(() => {
      status.relang();
      combo.relang();
      eclipse.relang();
      death.relang();
      death.setNote(fellHtml(deathFell));
      clear.relang();
      renderKeyHints(keys);
      run.relang();
      coopHud.relang();
      tutorial.relang();
    }),
    onBindingsChange(() => {
      renderKeyHints(keys);
      tutorial.relang();
    }),
  ];

  return {
    update(dt: number): void {
      perf.update(dt);
      const p = ctx.sim.getPlayerEntity(ctx.localPlayer);
      if (p && p.id !== lastPlayerId) {
        const first = lastPlayerId < 0;
        lastPlayerId = p.id;
        if (!first) closeTrialModals();
      }
      const lost = status.update(p, dt);
      if (lost > 0 && p) vignette.pulse(lost / Math.max(1, p.maxHp));
      lowEdge.set(status.low);
      dmgDir.update(dt);
      combo.update(p);
      dock.update(p);
      eclipse.update(p ? p.eclipseTicks : 0);

      const inRun = run.inRun();
      if (inRun && (death.visible || clear.visible)) closeTrialModals();
      if (!inRun && p && p.action === "dead") {
        deadFor += dt;
        if (deadFor >= DEATH_DELAY_SEC && !death.visible) {
          deathFell = lastHit.snapshot();
          death.setNote(fellHtml(deathFell));
          banner.hide();
          death.setVisible(true);
        }
      } else if (deadFor > 0 || death.visible) {
        deadFor = 0;
        death.setVisible(false);
      }
      run.update(dt);
      tutorial.update(dt);
      coopHud.update(dt);
      floats.update(dt);
    },
    dispose(): void {
      for (const off of offs) off();
      window.removeEventListener("keydown", onKey, { capture: true });
      run.dispose();
      tutorial.dispose();
      lastHit.dispose();
      runSettings.dispose();
      autoBtn.dispose();
      coopHud.dispose();
      coopNotes.dispose();
      perf.dispose();
      camp.dispose();
      floats.dispose();
      dmgDir.dispose();
      releaseSkillDock(ctx.uiRoot, dock);
      hud.remove();
    },
  };
}
