import "./camp.css";
import type { PresentationContext } from "../../game/context";
import { onLangChange, t } from "../i18n";
import { createPauseObjective } from "../pauseObjective";
import { createSettingsScreen } from "./settings";
import { createToast } from "./toast";

export interface RunSettings {
  close(): void;
  dispose(): void;
}

export function createRunSettings(ctx: PresentationContext, hudSafe: HTMLElement): RunSettings {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nst-run-gear";
  btn.innerHTML = `<span><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1.2"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2"/></svg></span><kbd class="nst-hkey" aria-hidden="true">Esc</kbd>`;
  hudSafe.appendChild(btn);

  const layer = document.createElement("div");
  layer.className = "nst-camp-theme nst-camp-host nst-run-set";
  ctx.uiRoot.appendChild(layer);
  const toast = createToast(layer);
  const screen = createSettingsScreen({ ctx, host: layer, requestClose: () => setOpen(false) }, { inRun: true, toast });
  const objective = createPauseObjective(layer.querySelector<HTMLElement>(".nst-set") ?? layer, ctx);

  function setOpen(on: boolean): void {
    if (on) {
      if (ctx.sim.run.state.phase !== "idle") objective.refresh();
      screen.open();
    }
    else screen.close();
    ctx.actions.setPaused(on && ctx.app.mode === "run");
  }
  const toggle = (): void => setOpen(!screen.isOpen());

  const relang = (): void => {
    btn.setAttribute("aria-label", t("hud.pause"));
    btn.setAttribute("aria-keyshortcuts", "Escape");
    btn.title = `${t("hud.pause")} (Esc)`;
  };
  relang();

  btn.addEventListener("pointerdown", (e) => e.stopPropagation());
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    btn.blur();
    toggle();
  });

  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== "Escape" || ctx.app.mode !== "run") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (screen.isOpen() && screen.handleEscape?.()) return;
    toggle();
  };
  window.addEventListener("keydown", onKey, { capture: true });

  const autoPause = (): void => {
    if (ctx.app.mode !== "run" || screen.isOpen() || ctx.coop.state.status !== "idle") return;
    const phase = ctx.sim.run.state.phase;
    if (phase !== "fighting" && phase !== "door") return;
    setOpen(true);
  };
  const onVisibility = (): void => {
    if (document.visibilityState === "hidden") autoPause();
  };
  window.addEventListener("blur", autoPause);
  document.addEventListener("visibilitychange", onVisibility);

  const offs = [
    onLangChange(relang),
    ctx.app.onMode((m) => {
      if (m !== "run") setOpen(false);
    }),
  ];

  return {
    close: () => setOpen(false),
    dispose(): void {
      for (const off of offs) off();
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("blur", autoPause);
      document.removeEventListener("visibilitychange", onVisibility);
      objective.dispose();
      screen.dispose();
      toast.dispose();
      layer.remove();
      btn.remove();
    },
  };
}
