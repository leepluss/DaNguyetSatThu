import "./tutorial.css";
import "./strings";
import { COMBAT, MOVES } from "../../data/moves";
import type { PresentationContext } from "../../game/context";
import { getBindings } from "../../input/bindings";
import { onLangChange, t } from "../i18n";
import { ICONS, rewardIconSvg } from "../icons";
import { keyLabel, primaryKey } from "../keyLabels";
import type { DockSlot, SkillDock } from "../skillDock";
import { isTouchMode, onTouchModeChange } from "../touchMode";
import { isTutorialStage } from "../../data/stages";
import { markTutorialDone, onTutorialReset } from "./store";

type CoreId = "move" | "attack" | "dash" | "skills" | "ready";
type TipId = "telegraph" | "combo" | "ult" | "reward" | "door";
type StepId = CoreId | TipId;

const CORE: readonly CoreId[] = ["move", "attack", "dash", "skills", "ready"];
const TIPS: readonly TipId[] = ["telegraph", "combo", "ult", "reward", "door"];
const ALL: readonly StepId[] = [...CORE, ...TIPS];
const COUNTED = 4;

const START_DELAY_SEC = 2.4;
const DONE_HOLD_SEC = 1;
const MOVE_GOAL_M = 5;
const ATTACK_GOAL = 4;
const DASH_GOAL = 2;
const TIP_SEC = 7;
const READY_SEC = 5;
const ULT_MAX_SEC = 16;
const REWARD_GAP_PX = 8;
const REWARD_CLEAR_MAX = 0.45;
const READ_SEC = 2.4;
const SLOW_READ = 0.25;
const SLOW_HOLD = 0.5;
const SLOW_TIP = 0.3;
const SLOW_EASE = 7;
const STALL_SEC = 0.4;

const PRIORITY: Readonly<Record<StepId, number>> = {
  move: 1,
  attack: 1,
  dash: 1,
  skills: 1,
  ready: 1,
  combo: 1,
  ult: 1,
  telegraph: 3,
  door: 4,
  reward: 5,
};

const SKILL_SLOTS = ["skill1", "skill2", "skill3"] as const;
const SKILL_BUTTONS = ["Skill1", "Skill2", "Skill3"] as const;

const SVG_S = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const GLYPHS: Readonly<Record<StepId, string>> = {
  move: `<svg viewBox="0 0 48 48"><g ${SVG_S} stroke-width="3.2">
    <path d="M24 6 V42 M6 24 H42"/><path d="M18 12 L24 6 L30 12 M18 36 L24 42 L30 36 M12 18 L6 24 L12 30 M36 18 L42 24 L36 30"/></g></svg>`,
  attack: ICONS.attack,
  dash: ICONS.dash,
  skills: ICONS.skill1,
  ready: `<svg viewBox="0 0 48 48"><path fill="currentColor" d="M30 5 A19 19 0 1 0 43 35 A15 15 0 1 1 30 5Z"/></svg>`,
  telegraph: `<svg viewBox="0 0 48 48"><g ${SVG_S} stroke-width="3"><circle cx="24" cy="24" r="17" stroke-dasharray="4 4"/>
    <path d="M24 14 V27" stroke-width="4"/></g><circle cx="24" cy="33.5" r="2.6" fill="currentColor"/></svg>`,
  combo: rewardIconSvg("cruelty"),
  ult: rewardIconSvg("moonHunger"),
  reward: `<svg viewBox="0 0 48 48"><g ${SVG_S} stroke-width="2.8">
    <rect x="6" y="13" width="13" height="20" rx="3" transform="rotate(-12 12 23)"/>
    <rect x="17.5" y="10" width="13" height="22" rx="3"/>
    <rect x="29" y="13" width="13" height="20" rx="3" transform="rotate(12 36 23)"/></g></svg>`,
  door: `<svg viewBox="0 0 48 48"><g ${SVG_S} stroke-width="3.4"><path d="M24 40 V10 M13 20 L24 9 L35 20"/></g></svg>`,
};

const SLOW_SVG = `<svg viewBox="0 0 48 48"><g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6 H34 M14 42 H34 M16 6 C16 18 32 20 32 24 C32 28 16 30 16 42 M32 6 C32 18 16 20 16 24 C16 28 32 30 32 42"/></g></svg>`;

const CHECK_SVG = `<svg viewBox="0 0 48 48"><path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M12 25 L21 34 L37 15"/></svg>`;

const kbd = (s: string): string => `<kbd>${s}</kbd>`;

export interface Tutorial {
  update(dt: number): void;
  relang(): void;
  dispose(): void;
}

export function createTutorial(ctx: PresentationContext, parent: HTMLElement, dock: SkillDock): Tutorial {
  const root = document.createElement("div");
  root.className = "nst-tut";
  root.innerHTML = `<div class="nst-tut-card">
      <div class="nst-tut-icon"><span class="nst-tut-glyph"></span><span class="nst-tut-ok">${CHECK_SVG}</span></div>
      <div class="nst-tut-main">
        <div class="nst-tut-head"><span class="nst-tut-kicker"></span><span class="nst-tut-dots"></span><span class="nst-tut-slowchip">${SLOW_SVG}<span></span></span>
          <button type="button" class="nst-tut-skip"></button></div>
        <div class="nst-tut-title"></div>
        <div class="nst-tut-text"></div>
        <div class="nst-tut-checks"></div>
        <div class="nst-tut-bar"><i></i></div>
      </div>
    </div>`;
  parent.appendChild(root);
  const stickZone = (): HTMLElement | null => dock.root.querySelector<HTMLElement>(".nst-stick-zone");
  let stickOn = false;
  const setStick = (on: boolean): void => {
    if (on === stickOn) return;
    stickOn = on;
    stickZone()?.classList.toggle("nst-tut-focus", on);
  };

  const q = <T extends HTMLElement>(sel: string): T => root.querySelector(sel) as T;
  const card = q<HTMLElement>(".nst-tut-card");
  const glyph = q<HTMLElement>(".nst-tut-glyph");
  const kicker = q<HTMLElement>(".nst-tut-kicker");
  const dots = q<HTMLElement>(".nst-tut-dots");
  const skip = q<HTMLButtonElement>(".nst-tut-skip");
  const title = q<HTMLElement>(".nst-tut-title");
  const text = q<HTMLElement>(".nst-tut-text");
  const checks = q<HTMLElement>(".nst-tut-checks");
  const barFill = q<HTMLElement>(".nst-tut-bar > i");

  let seen = new Set<string>();
  let slow = 1;
  let sentSlow = 1;
  let active: StepId | null = null;
  let shownFor = 0;
  let doneFor = -1;
  let coreReady = false;
  let startIn = -1;
  const queue: TipId[] = [];
  let moved = 0;
  let attacks = 0;
  let dashes = 0;
  const skillsUsed = [false, false, false];
  let ultUsed = false;
  let lastId = -1;
  let lastTick = -1;
  let stall = 0;
  let lastX = 0;
  let lastZ = 0;
  let shown = false;
  let barKey = "";
  let checksKey = "";
  let focusKey = "";
  let touch = isTouchMode();

  const allSeen = (): boolean => ALL.every((id) => seen.has(id));
  const me = () => ctx.sim.getPlayerEntity(ctx.localPlayer);
  const state = () => ctx.sim.run.state;

  function markSeen(id: StepId): void {
    seen.add(id);
  }

  const training = (): boolean => isTutorialStage(state().stageId);

  function slowTarget(): number {
    if (!active || doneFor >= 0) return 1;
    switch (active) {
      case "reward":
      case "door":
      case "ready":
        return 1;
      case "telegraph":
        return SLOW_TIP;
      case "combo":
        return shownFor < READ_SEC ? SLOW_HOLD : 1;
      case "ult":
        return shownFor < READ_SEC ? SLOW_TIP : SLOW_HOLD;
      default:
        return shownFor < READ_SEC ? SLOW_READ : SLOW_HOLD;
    }
  }

  function setSlow(v: number): void {
    slow = v;
    if (Math.abs(v - sentSlow) < 0.004 && !(v === 1 && sentSlow !== 1)) return;
    sentSlow = v;
    ctx.actions.setSlowMo?.(v);
    const on = v < 0.9;
    root.classList.toggle("slow", on);
    hudEl.classList.toggle("nst-tut-slow", on);
  }

  function resetProgress(): void {
    moved = 0;
    attacks = 0;
    dashes = 0;
    skillsUsed.fill(false);
    ultUsed = false;
    queue.length = 0;
    active = null;
    doneFor = -1;
    shownFor = 0;
  }

  const num = (v: number): string => String(v).replace(".", t("num.decimal"));

  function moveKeys(): string {
    const b = getBindings();
    return [b.moveUp, b.moveLeft, b.moveDown, b.moveRight].map((l) => kbd(keyLabel(l[0] ?? ""))).join("");
  }

  function bodyHtml(id: StepId): string {
    const dev = touch ? "touch" : "pc";
    switch (id) {
      case "move":
        return t(`tut.move.${dev}`, { keys: moveKeys() });
      case "attack":
        return t(`tut.attack.${dev}`, { k: kbd(primaryKey("Attack")) });
      case "dash":
        return t(`tut.dash.${dev}`, { k: kbd(primaryKey("Dash")), n: COMBAT.dashCharges });
      case "skills":
        return t(`tut.skills.${dev}`);
      case "ready":
        return t(training() ? "tut.ready.train" : "tut.ready.text", { total: state().roomTotal || 10 });
      case "telegraph":
        return t(`tut.telegraph.${dev}`, { k: kbd(primaryKey("Dash")) });
      case "combo": {
        const [a = 10, b = 25, c = 50] = COMBAT.comboTiers;
        return t("tut.combo.text", { a, b, c, s: num(COMBAT.comboDropSec) });
      }
      case "ult":
        return t(`tut.ult.${dev}`, { k: kbd(primaryKey("Ultimate")), s: num(COMBAT.eclipseDurationSec) });
      case "reward":
        return `${t(`tut.reward.${dev}`)}<span class="nst-tut-sub">${t("tut.reward.cats")}</span>`;
      case "door":
        return t("tut.door.text");
    }
  }

  function titleText(id: StepId): string {
    return t(`tut.${id}.title`);
  }

  function render(): void {
    if (!active) return;
    const id = active;
    const core = (CORE as readonly string[]).includes(id);
    root.dataset.step = id;
    root.classList.toggle("tip", !core);
    root.classList.toggle("top", id === "reward");
    glyph.innerHTML = GLYPHS[id];
    const idx = CORE.indexOf(id as CoreId);
    if (core && idx < COUNTED) {
      kicker.textContent = t("tut.kicker", { n: idx + 1, total: COUNTED });
      dots.innerHTML = Array.from({ length: COUNTED }, (_, i) => `<i class="${i < idx ? "on" : i === idx ? "cur" : ""}"></i>`).join("");
    } else {
      kicker.textContent = core ? t("tut.complete") : t("tut.kickerTip");
      dots.innerHTML = "";
    }
    skip.textContent = t("tut.skip");
    const chip = root.querySelector<HTMLElement>(".nst-tut-slowchip > span");
    if (chip) chip.textContent = t("tut.slow");
    skip.setAttribute("aria-label", t("tut.skipLabel"));
    skip.title = t("tut.skipLabel");
    title.textContent = titleText(id);
    text.innerHTML = bodyHtml(id);
    if (id === "skills") {
      const dmax = MOVES.pursuit?.params?.maxTargets ?? 3;
      checks.innerHTML = SKILL_SLOTS.map((slot, i) => {
        const key = touch ? "" : kbd(primaryKey(SKILL_BUTTONS[i]!));
        const desc = t(`tut.${slot}.desc`, { n: dmax });
        return `<div class="nst-tut-check" data-i="${i}"><span class="nst-tut-mini">${ICONS[slot]}</span>${key}<b>${t(`skill.${slot}`)}</b><span class="nst-tut-desc">${desc}</span><span class="nst-tut-tick">${CHECK_SVG}</span></div>`;
      }).join("");
    } else checks.innerHTML = "";
    checksKey = "";
    barKey = "";
  }

  function progress(id: StepId): number | null {
    switch (id) {
      case "move":
        return moved / MOVE_GOAL_M;
      case "attack":
        return attacks / ATTACK_GOAL;
      case "dash":
        return dashes / DASH_GOAL;
      case "skills":
        return skillsUsed.filter(Boolean).length / 3;
      case "ready":
        return 1 - shownFor / READY_SEC;
      case "telegraph":
      case "combo":
        return 1 - shownFor / TIP_SEC;
      case "ult":
        return 1 - shownFor / ULT_MAX_SEC;
      case "reward":
      case "door":
        return null;
    }
  }

  function achieved(id: StepId): boolean {
    switch (id) {
      case "move":
        return moved >= MOVE_GOAL_M;
      case "attack":
        return attacks >= ATTACK_GOAL;
      case "dash":
        return dashes >= DASH_GOAL;
      case "skills":
        return skillsUsed.every(Boolean);
      case "ult":
        return ultUsed;
      default:
        return false;
    }
  }

  function expired(id: StepId): boolean {
    switch (id) {
      case "ready":
        return shownFor >= READY_SEC;
      case "telegraph":
      case "combo":
        return shownFor >= TIP_SEC;
      case "ult":
        return shownFor >= ULT_MAX_SEC;
      case "reward":
        return !rewardOpen();
      case "door":
        return state().phase !== "door";
      default:
        return false;
    }
  }

  const rewardOpen = (): boolean => !!state().players[ctx.localPlayer]?.offer;
  const ultReady = (): boolean => {
    const p = me();
    return !!p && p.eclipseTicks <= 0 && p.gauge >= COMBAT.gaugeMax;
  };

  function candidate(): StepId | null {
    if (rewardOpen()) return seen.has("reward") ? null : "reward";
    if (state().phase === "door" && !seen.has("door")) return "door";
    for (let i = queue.length - 1; i >= 0; i--) {
      const id = queue[i]!;
      if (seen.has(id) || (id === "ult" && !ultReady())) queue.splice(i, 1);
    }
    if (queue.length > 0) return queue[0]!;
    if (!coreReady) return null;
    return CORE.find((id) => !seen.has(id)) ?? null;
  }

  function enqueue(id: TipId): void {
    if (seen.has(id) || queue.includes(id) || active === id) return;
    queue.push(id);
  }

  function activate(id: StepId | null): void {
    if (id === active) return;
    active = id;
    shownFor = 0;
    doneFor = -1;
    const i = id ? queue.indexOf(id as TipId) : -1;
    if (i >= 0) queue.splice(i, 1);
    root.classList.remove("done");
    if (id) {
      render();
      card.classList.remove("enter");
      void card.offsetWidth;
      card.classList.add("enter");
    }
  }

  function suspend(): void {
    if (active && (active === "telegraph" || active === "combo" || active === "ult")) queue.unshift(active);
    active = null;
  }

  function setShown(on: boolean): void {
    if (on === shown) return;
    shown = on;
    root.classList.toggle("on", on);
    hudEl.classList.toggle("nst-tut-on", on);
  }

  function setFocus(slots: readonly DockSlot[]): void {
    const key = slots.join(",");
    if (key === focusKey) return;
    focusKey = key;
    for (const [slot, el] of Object.entries(dock.seals) as Array<[DockSlot, HTMLElement]>) {
      el.classList.toggle("nst-tut-focus", slots.includes(slot));
    }
  }

  function focusFor(id: StepId | null): DockSlot[] {
    if (!id || doneFor >= 0) return [];
    switch (id) {
      case "attack":
        return ["attack"];
      case "dash":
        return ["dash"];
      case "skills":
        return SKILL_SLOTS.filter((_, i) => !skillsUsed[i]);
      case "ult":
        return ["ultimate"];
      case "telegraph":
        return ["dash"];
      default:
        return [];
    }
  }

  function paint(): void {
    if (!active) return;
    const p = progress(active);
    const pk = p === null ? "none" : (Math.round(Math.min(1, Math.max(0, p)) * 200) / 200).toFixed(3);
    if (pk !== barKey) {
      barKey = pk;
      root.classList.toggle("no-bar", p === null);
      if (p !== null) barFill.style.transform = `scaleX(${pk})`;
    }
    if (active === "skills") {
      const ck = skillsUsed.map((u) => (u ? 1 : 0)).join("");
      if (ck !== checksKey) {
        checksKey = ck;
        checks.querySelectorAll<HTMLElement>(".nst-tut-check").forEach((el, i) => el.classList.toggle("on", !!skillsUsed[i]));
      }
    }
  }

  const hudEl = parent.closest<HTMLElement>(".nst-hud") ?? parent;
  let clearPx = 0;
  function cardBottomInHud(): number {
    let y = root.offsetHeight;
    let n: HTMLElement | null = root;
    while (n && n !== hudEl) {
      y += n.offsetTop;
      n = n.offsetParent as HTMLElement | null;
    }
    if (n === hudEl) return y;
    return root.getBoundingClientRect().bottom - hudEl.getBoundingClientRect().top;
  }
  function setRewardClear(on: boolean): void {
    const px = on ? Math.round(Math.min(cardBottomInHud() + REWARD_GAP_PX, hudEl.clientHeight * REWARD_CLEAR_MAX)) : 0;
    if (px === clearPx) return;
    clearPx = px;
    if (px > 0) hudEl.style.setProperty("--nst-tut-clear", `${px}px`);
    else hudEl.style.removeProperty("--nst-tut-clear");
  }

  function hideAll(): void {
    setSlow(1);
    setShown(false);
    setFocus([]);
    setStick(false);
    setRewardClear(false);
  }

  const isMe = (id: number): boolean => me()?.id === id;

  const offs = [
    ctx.bus.on("runStart", () => {
      seen = new Set();
      resetProgress();
      coreReady = false;
      startIn = START_DELAY_SEC;
      hideAll();
    }),
    ctx.bus.on("roomEnter", (e) => {
      if (!coreReady && startIn < 0) startIn = START_DELAY_SEC;
      if (e.index > 0 && active === "door") {
        markSeen("door");
        activate(null);
      }
      lastId = -1;
    }),
    ctx.bus.on("actionStart", (e) => {
      if (!isMe(e.id) || !shown || doneFor >= 0) return;
      if (active === "attack" && e.slot === "attack") attacks++;
      else if (active === "dash" && e.slot === "dash") dashes++;
      else if (active === "skills") {
        const i = SKILL_SLOTS.indexOf(e.slot as (typeof SKILL_SLOTS)[number]);
        if (i >= 0) skillsUsed[i] = true;
      }
    }),
    ctx.bus.on("eclipse", (e) => {
      if (!e.active || !isMe(e.id)) return;
      if (active === "ult") ultUsed = true;
      else markSeen("ult");
    }),
    ctx.bus.on("telegraph", (e) => {
      const ent = ctx.sim.getEntity(e.id);
      if (ent && ent.kind === "enemy" && coreReady && (!training() || seen.has("dash"))) enqueue("telegraph");
    }),
    ctx.bus.on("combo", (e) => {
      if (e.tierUp && e.tier >= 1 && isMe(e.id) && (!training() || seen.has("attack"))) enqueue("combo");
    }),
    ctx.bus.on("rewardPicked", (e) => {
      if (e.playerId === ctx.localPlayer && active === "reward") {
        markSeen("reward");
        activate(null);
      }
    }),
    onTouchModeChange((on) => {
      touch = on;
      render();
    }),
    onTutorialReset(() => {
      seen = new Set();
      resetProgress();
      coreReady = false;
      startIn = state().phase !== "idle" ? 0.6 : -1;
      hideAll();
    }),
    onLangChange(() => render()),
  ];

  skip.addEventListener("pointerdown", (e) => e.stopPropagation());
  skip.addEventListener("click", (e) => {
    e.stopPropagation();
    skip.blur();
    for (const id of ALL) seen.add(id);
    if (training()) markTutorialDone();
    activate(null);
    hideAll();
  });

  return {
    update(realDt: number): void {
      const tick = ctx.sim.tick;
      if (tick !== lastTick) {
        lastTick = tick;
        stall = 0;
      } else stall += realDt;
      const dt = stall > STALL_SEC ? 0 : realDt;
      const s = state();
      const p = me();
      const live =
        ctx.app.mode === "run" &&
        (s.phase === "fighting" || s.phase === "reward" || s.phase === "door") &&
        !ctx.auto?.on &&
        !!p &&
        p.action !== "dead";
      if (!live || !training() || allSeen()) {
        hideAll();
        return;
      }

      if (p.id !== lastId) {
        lastId = p.id;
        lastX = p.x;
        lastZ = p.z;
      }
      const d = Math.hypot(p.x - lastX, p.z - lastZ);
      lastX = p.x;
      lastZ = p.z;
      if (active === "move" && shown && doneFor < 0 && p.action === "none" && d < 1.5) moved += d;

      if (!coreReady && startIn >= 0) {
        startIn -= dt;
        if (startIn <= 0) coreReady = true;
      }
      if (!seen.has("ult") && ultReady() && (!training() || seen.has("skills"))) enqueue("ult");

      if (doneFor >= 0) {
        doneFor += dt;
        if (doneFor >= DONE_HOLD_SEC && active) {
          markSeen(active);
          activate(null);
        }
      } else if (active) {
        if (achieved(active)) {
          doneFor = 0;
          root.classList.add("done");
          kicker.textContent = t("tut.done");
          paint();
        } else if (expired(active)) {
          if ((active !== "reward" && active !== "door") || shownFor > 1) markSeen(active);
          activate(null);
        }
      }

      if (doneFor < 0) {
        const next = candidate();
        if (next !== active && (active === null || (next !== null && PRIORITY[next] > PRIORITY[active]))) {
          if (active) suspend();
          activate(next);
        }
        if (active && active !== "reward" && rewardOpen()) suspend();
      }

      const visible = active !== null;
      setShown(visible);
      if (visible) {
        shownFor += dt;
        paint();
      }
      setFocus(focusFor(active));
      setStick(active === "move" && doneFor < 0);
      setRewardClear(visible && active === "reward");
      const target = dt > 0 ? slowTarget() : slow;
      setSlow(target >= slow ? Math.min(target, slow + (target - slow) * Math.min(1, realDt * SLOW_EASE * 1.6) + 0.002) : Math.max(target, slow + (target - slow) * Math.min(1, realDt * SLOW_EASE)));
    },
    relang: render,
    dispose(): void {
      for (const off of offs) off();
      setSlow(1);
      setFocus([]);
      setStick(false);
      setRewardClear(false);
      root.remove();
    },
  };
}
