import "./camp.css";
import "./shell.css";
import { CHAPTERS } from "../../data/chapters";
import { CHEST_LIST } from "../../data/chests";
import { EQUIP_SLOTS } from "../../data/equipment";
import { SIGIL_NODES } from "../../data/sigils";
import { FIRE_POS } from "../../render/camp/campProps";
import type { AppMode, PresentationContext } from "../../game/context";
import { flagScreen } from "../htmlFlags";
import { onLangChange, t } from "../i18n";
import { escapeHtml, groupNumber } from "../runText";
import { mountHeroAvatar } from "../storyText";
import { createStoryViewer } from "../story/storyViewer";
import type { StoryViewer } from "../story/storyViewer";
import { CAMP_ICONS } from "./campIcons";
import { MENU_GLYPHS, sealArt, skillImg } from "../icons";
import { attachTips } from "./tips";
import { installUiFeedback } from "../uiFeedback";
import { createCoopCampStrip } from "../coop/campStrip";
import { createCoopScreen } from "../coop/lobby";
import { createChestScreen } from "./chest";
import { createCodexScreen } from "./codex";
import { createEquipmentScreen } from "./equipment";
import { powerTipHtml } from "./equipment/heroStats";
import { createCampNpcs } from "./npc";
import type { NpcScreen } from "./npc";
import { setText } from "./screenFrame";
import { createSettingsScreen } from "./settings";
import { createSigilScreen } from "./sigil";
import { createStageScreen } from "./stages";
import { createToast } from "./toast";
import { createMainMenu } from "./mainMenu";
import { CAMP_HOTKEYS as HOTKEYS } from "./campKeys";
import type { CampScreen, CampScreenFactory } from "./types";

export type CampScreenName = "stages" | "equip" | "sigil" | "chest" | "codex" | "settings" | "coop";

export interface CampShell {
  open(name: CampScreenName): void;
  closeAll(): void;
  talk(npc: "smith" | "keeper" | "merchant"): void;
  readonly story: StoryViewer;
  checkStory(): void;
  dispose(): void;
}

type Res = "gold" | "crystal" | "shard";
const RES: readonly Res[] = ["gold", "crystal", "shard"];

const RING = ["equip", "sigil", "chest", "codex"] as const;

const keyChip = (name: CampScreenName): string => {
  const k = HOTKEYS[name];
  return k ? `<kbd class="nst-camp-key" aria-hidden="true">${k.label}</kbd>` : "";
};

const NPC_SCREEN: Record<NpcScreen, CampScreenName> = { equipment: "equip", sigil: "sigil", chest: "chest" };

export function createCampShell(ctx: PresentationContext, opts: { menu?: boolean } = {}): CampShell {
  const meta = ctx.meta;
  const root = document.createElement("div");
  root.className = "nst-camp nst-camp-theme";
  const menuSvg = (name: keyof typeof MENU_GLYPHS): string => `<svg viewBox="0 0 48 48" aria-hidden="true">${MENU_GLYPHS[name]}</svg>`;
  const ringBtn = (name: (typeof RING)[number]): string =>
    `<button type="button" class="nst-camp-rbtn art" data-open="${name}"><span class="nst-camp-rbtn-disc art">${sealArt(name)}${keyChip(name)}</span><span class="nst-camp-rbtn-label"></span><i class="nst-camp-dot"></i></button>`;
  root.innerHTML = `<div class="nst-camp-shell">
      <div class="nst-camp-id">
        <div class="nst-camp-name"><span class="nst-camp-seal">${CAMP_ICONS.sigil}</span><span class="nst-camp-hero"></span></div>
        <div class="nst-camp-power"><span class="nst-camp-power-icon">${CAMP_ICONS.power}</span><span class="nst-camp-power-label"></span><b></b></div>
        <div class="nst-camp-pills">${RES.map(
          (r) => `<span class="nst-camp-pill ${r}" data-res="${r}" tabindex="0">${sealArt(r)}<b></b></span>`,
        ).join("")}</div>
      </div>
      <div class="nst-camp-top"><button type="button" class="nst-camp-rbtn nst-camp-coopbtn" data-open="coop"><span class="nst-camp-rbtn-disc">${menuSvg("coop")}</span><span class="nst-camp-rbtn-label"></span></button><button type="button" class="nst-camp-rbtn nst-camp-gear" data-open="settings"><span class="nst-camp-rbtn-disc">${menuSvg("settings")}</span><span class="nst-camp-rbtn-label"></span></button></div>
      <div class="nst-npcs"></div>
      <div class="nst-camp-actions">
        <button type="button" class="nst-camp-rbtn nst-camp-sortie" data-open="stages"><span class="nst-camp-rbtn-disc">${skillImg("attack")}${keyChip("stages")}</span><span class="nst-camp-rbtn-label"></span></button>
        ${RING.map(ringBtn).join("")}
      </div>
    </div>
    <button type="button" class="nst-camp-fire"><i class="nst-camp-fire-ring" aria-hidden="true"></i><span class="nst-camp-fire-tag">${CAMP_ICONS.sortie}<b></b></span></button>
    <div class="nst-camp-host"></div>`;
  ctx.uiRoot.appendChild(root);
  const q = <T extends HTMLElement>(sel: string): T => root.querySelector(sel) as T;
  const host = q<HTMLElement>(".nst-camp-host");
  const toast = createToast(root);
  attachTips(q<HTMLElement>(".nst-camp-shell"));
  installUiFeedback();
  const story = createStoryViewer(root, meta);
  const heroEl = q<HTMLElement>(".nst-camp-hero");
  mountHeroAvatar(q<HTMLElement>(".nst-camp-seal"));
  const powerLabel = q<HTMLElement>(".nst-camp-power-label");
  const powerNum = q<HTMLElement>(".nst-camp-power b");
  const powerEl = q<HTMLElement>(".nst-camp-power");
  const pills = {} as Record<Res, { el: HTMLElement; num: HTMLElement; last: number }>;
  for (const r of RES) {
    const el = q<HTMLElement>(`.nst-camp-pill.${r}`);
    pills[r] = { el, num: el.querySelector("b") as HTMLElement, last: -1 };
  }
  const btn = (name: CampScreenName): HTMLButtonElement => q(`[data-open="${name}"]`);
  const fire = q<HTMLButtonElement>(".nst-camp-fire");
  const fireLabel = fire.querySelector("b") as HTMLElement;
  const firePt = { x: 0, y: 0 };
  fire.addEventListener("click", (e) => {
    e.stopPropagation();
    fire.blur();
    btn("stages").click();
  });
  const placeFire = (): void => {
    if (ctx.app.mode !== "camp") return;
    const r = root.getBoundingClientRect();
    const ok = ctx.view?.worldToScreen?.(FIRE_POS.x, 0.35, FIRE_POS.z, firePt) === true;
    const x = ok ? firePt.x : r.width * 0.5;
    const y = ok ? firePt.y : r.height * 0.66;
    fire.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };
  const fireTimer = window.setInterval(placeFire, 250);

  root.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button, .nst-camp-screen, .nst-talk, .nst-story")) e.stopPropagation();
  });
  q<HTMLElement>(".nst-camp-shell").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-open]");
    if (!b) return;
    e.stopPropagation();
    b.blur();
    if (b.dataset.open === "stages" && coopStrip.sortieLocked()) {
      toast.show(t("coop.notice.waitHost"));
      return;
    }
    open(b.dataset.open as CampScreenName);
  });
  const coopStrip = createCoopCampStrip(ctx, {
    shell: q<HTMLElement>(".nst-camp-shell"),
    coopBtn: btn("coop"),
    sortieBtn: btn("stages"),
    sortieLabel: () => t("camp.sortie"),
  });

  let talking = false;
  const npcs = createCampNpcs({
    meta,
    row: q<HTMLElement>(".nst-npcs"),
    overlay: root,
    openScreen: (s) => open(NPC_SCREEN[s]),
    onTalk: (on) => {
      talking = on;
      syncCovered();
    },
  });

  const factories: Record<CampScreenName, CampScreenFactory> = {
    stages: (deps) => createStageScreen(deps, toast, story),
    equip: createEquipmentScreen,
    sigil: createSigilScreen,
    chest: (deps) => createChestScreen(deps, toast),
    codex: (deps) => createCodexScreen(deps, story),
    settings: (deps) => createSettingsScreen(deps, { inRun: false, toast }),
    coop: (deps) => createCoopScreen(deps, toast, () => open("stages")),
  };
  const screens = new Map<CampScreenName, CampScreen>();
  let current: CampScreenName | null = null;

  function screen(name: CampScreenName): CampScreen {
    let s = screens.get(name);
    if (!s) {
      s = factories[name]({ ctx, host, requestClose: () => closeAll() });
      screens.set(name, s);
    }
    return s;
  }

  function syncCovered(): void {
    root.classList.toggle("screen-open", current !== null || talking);
    flagScreen(root, current !== null || talking);
  }

  function open(name: CampScreenName): void {
    if (current === name && screen(name).isOpen()) return;
    closeAll();
    current = name;
    screen(name).open();
    syncCovered();
  }

  function closeAll(): void {
    npcs.closeTalk();
    for (const s of screens.values()) if (s.isOpen()) s.close();
    current = null;
    syncCovered();
  }

  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== "Escape" || ctx.app.mode !== "camp" || story.isOpen()) return;
    if (current === null && !talking) {
      if (menu.isOpen() || e.repeat) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      open("settings");
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (current !== null && screens.get(current)?.handleEscape?.()) return;
    closeAll();
  };
  window.addEventListener("keydown", onKey, { capture: true });

  const onHotkey = (e: KeyboardEvent): void => {
    if (ctx.app.mode !== "camp" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (current !== null || talking || story.isOpen() || menu.isOpen()) return;
    const tgt = e.target as HTMLElement | null;
    if (tgt && (tgt.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName))) return;
    const name = (Object.keys(HOTKEYS) as CampScreenName[]).find((n) => HOTKEYS[n]?.code === e.code);
    if (!name) return;
    e.preventDefault();
    btn(name).click();
  };

  let menuPending = opts.menu === true && ctx.app.mode !== "run";
  const menu = createMainMenu(root, host, {
    hasSave: () => Object.values(meta.data.stages).some((r) => r.clears > 0) || meta.data.seen?.prologue === true,
    blocked: () => current !== null || story.isOpen(),
    onStart: () => {
      menuPending = false;
      setMenu(false);
      checkStory();
    },
    onOpen: (name) => open(name),
  });
  window.addEventListener("keydown", onHotkey);
  function setMenu(on: boolean): void {
    if (on) menu.show();
    else menu.hide();
    document.documentElement.classList.toggle("nst-camp-menu", on);
  }

  function checkStory(): void {
    if (ctx.app.mode !== "camp") return;
    if (menuPending) {
      if (!menu.isOpen()) setMenu(true);
      return;
    }
    const ids: string[] = [];
    if (story.shouldShow("prologue")) ids.push("prologue");
    for (const ch of CHAPTERS) {
      const last = ch.stages[ch.stages.length - 1];
      if (last && (meta.stageRecord(last)?.clears ?? 0) > 0 && story.shouldShow(`ch${ch.id}Outro`)) ids.push(`ch${ch.id}Outro`);
    }
    if (ids.length === 0) return;
    closeAll();
    for (const id of ids) void story.play(id);
  }

  function relang(): void {
    setText(heroEl, t("camp.hero"));
    setText(powerLabel, t("camp.power"));
    setText(fireLabel, t("camp.fireHint"));
    fire.setAttribute("aria-label", t("camp.fireHint"));
    const labels: Record<CampScreenName, string> = {
      stages: t("camp.sortie"),
      equip: t("camp.equip"),
      sigil: t("camp.sigil"),
      chest: t("camp.chest"),
      codex: t("camp.codex"),
      settings: t("camp.settings"),
      coop: t("camp.coop"),
    };
    for (const name of Object.keys(labels) as CampScreenName[]) {
      const b = btn(name);
      setText(b.querySelector(".nst-camp-rbtn-label") as HTMLElement, labels[name]);
      b.setAttribute("aria-label", labels[name]);
      const hk = HOTKEYS[name];
      if (hk) {
        b.setAttribute("aria-keyshortcuts", hk.label);
        b.title = `${labels[name]} (${hk.label})`;
      }
    }
    for (const r of RES) {
      pills[r].el.dataset.tip = `<b>${escapeHtml(t(`res.${r}`))}</b>${escapeHtml(t(`res.${r}Tip`))}`;
      pills[r].el.setAttribute("aria-label", t(`res.${r}`));
      pills[r].last = -1;
    }
    coopStrip.refresh();
    refresh(false);
  }

  function refresh(flash = true): void {
    const d = meta.data;
    const pw = meta.power();
    setText(powerNum, groupNumber(pw));
    powerEl.dataset.tip = powerTipHtml(meta);
    for (const r of RES) {
      const p = pills[r];
      const v = d[r];
      if (v === p.last) continue;
      const changed = p.last >= 0;
      p.last = v;
      setText(p.num, groupNumber(v));
      if (flash && changed) {
        p.el.classList.remove("flash");
        void p.el.offsetWidth;
        p.el.classList.add("flash");
      }
    }
    setDot("sigil", sigilUpgradable());
    setDot("equip", equipUpgradable());
    setDot("chest", chestAffordable());
    npcs.refresh();
  }

  function setDot(name: CampScreenName, on: boolean): void {
    const dot = btn(name).querySelector(".nst-camp-dot");
    if (dot && dot.classList.contains("on") !== on) dot.classList.toggle("on", on);
  }

  function sigilUpgradable(): boolean {
    const shard = meta.data.shard;
    for (const n of SIGIL_NODES) {
      if (!meta.sigilUnlocked(n.id)) continue;
      const cost = meta.sigilCost(n.id);
      if (cost > 0 && cost <= shard) return true;
    }
    return false;
  }

  function equipUpgradable(): boolean {
    const gold = meta.data.gold;
    for (const slot of EQUIP_SLOTS) {
      const uid = meta.data.equipped[slot];
      if (uid === null || uid === undefined) continue;
      const cost = meta.upgradeCost(uid);
      if (cost > 0 && cost <= gold) return true;
    }
    return false;
  }

  function chestAffordable(): boolean {
    try {
      const id = CHEST_LIST[0]?.id;
      if (!id) return false;
      const cost = meta.chestCost(id, 10);
      return cost > 0 && cost <= meta.data.crystal;
    } catch {
      return false;
    }
  }

  const onMode = (mode: AppMode): void => {
    if (mode === "run" && menuPending) {
      menuPending = false;
      setMenu(false);
    }
    if (mode !== "camp") closeAll();
    else {
      refresh(false);
      checkStory();
    }
  };

  relang();
  const offs = [meta.onChange(() => refresh()), onLangChange(relang), ctx.app.onMode(onMode)];
  checkStory();

  return {
    open,
    closeAll,
    talk: (id) => npcs.openTalk(id),
    story,
    checkStory,
    dispose(): void {
      for (const off of offs) off();
      window.clearInterval(fireTimer);
      window.removeEventListener("keydown", onKey, { capture: true });
      window.removeEventListener("keydown", onHotkey);
      for (const s of screens.values()) s.dispose();
      screens.clear();
      menu.dispose();
      document.documentElement.classList.remove("nst-camp-menu");
      npcs.dispose();
      coopStrip.dispose();
      story.dispose();
      toast.dispose();
      root.remove();
    },
  };
}
