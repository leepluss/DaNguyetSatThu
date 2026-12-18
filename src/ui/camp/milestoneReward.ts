import "./milestoneReward.css";
import { playUi } from "../../audio/index";
import type { ItemInstance, Rarity } from "../../data/equipment";
import { t } from "../i18n";
import { AURA_HOST, JUICE_COLORS, Sequence, auraHtml, burstAt, countUp, fxReveal, hasAura, popIn, reducedMotion, ringAt, riseIn } from "../juice";
import { chapterName, escapeHtml, groupNumber, itemName, itemSlot, rarityName } from "../runText";
import { itemArtHtml } from "./art";
import { CAMP_ICONS, SLOT_ICONS } from "./campIcons";

export interface MilestoneRewardData {
  chapterId: number;
  stars: number;
  gold: number;
  crystal: number;
  shard: number;
  itemRarity?: Rarity;
  item?: ItemInstance;
}

export interface MilestoneRewardPopup {
  show(d: MilestoneRewardData, onClose?: () => void): void;
  hide(): void;
  isOpen(): boolean;
  dispose(): void;
}

const GUARD_MS = 350;
const CARD_STEP_MS = 120;
const CARD_START_MS = 260;

export function createMilestonePopup(parent: HTMLElement): MilestoneRewardPopup {
  const root = document.createElement("div");
  root.className = "nst-msr";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.innerHTML = `<div class="nst-msr-box">
      <i class="nst-msr-rays" aria-hidden="true"></i>
      <div class="nst-msr-kicker"></div>
      <h3 class="nst-msr-title nst-ink"></h3>
      <div class="nst-msr-list"></div>
      <div class="nst-msr-note"></div>
      <button type="button" class="nst-camp-btn nst-msr-ok"></button>
    </div>`;
  parent.appendChild(root);
  const q = <T extends HTMLElement>(sel: string): T => root.querySelector(sel) as T;
  const box = q<HTMLElement>(".nst-msr-box");
  const kicker = q<HTMLElement>(".nst-msr-kicker");
  const title = q<HTMLElement>(".nst-msr-title");
  const list = q<HTMLElement>(".nst-msr-list");
  const note = q<HTMLElement>(".nst-msr-note");
  const ok = q<HTMLButtonElement>(".nst-msr-ok");

  let open = false;
  let openedAt = 0;
  let onClose: (() => void) | undefined;
  let seq = new Sequence();
  let stopCounts: (() => void)[] = [];

  function resCard(kind: "gold" | "crystal" | "shard", n: number): string {
    return `<div class="nst-msr-card ${kind}"><span class="nst-msr-ic">${CAMP_ICONS[kind]}</span><b data-n="${n}">+${groupNumber(n)}</b><small>${escapeHtml(t(`res.${kind}`))}</small></div>`;
  }

  function itemCard(r: Rarity, item: ItemInstance | undefined): string {
    const slot = item ? itemSlot(item) : undefined;
    const glow = item !== undefined && hasAura(r);
    const art = item ? `${glow ? auraHtml(r, item.uid) : ""}${itemArtHtml(item.defId)}${slot ? SLOT_ICONS[slot] : CAMP_ICONS.chest}` : CAMP_ICONS.chest;
    const name = item ? itemName(item) : rarityName(r);
    return `<div class="nst-msr-card item nst-camp-rar-${r}"><span class="nst-camp-item nst-camp-rar-${r}${glow ? ` ${AURA_HOST}` : ""}">${art}</span>
      <b>${escapeHtml(name)}</b><small>${escapeHtml(t("stage.item", { rarity: rarityName(r) }))}</small></div>`;
  }

  function show(d: MilestoneRewardData, close?: () => void): void {
    if (open) finish();
    open = true;
    openedAt = performance.now();
    onClose = close;
    seq.cancel(false);
    seq = new Sequence();

    const titleText = t("stage.msTitle", { n: d.stars });
    kicker.textContent = `${t("stage.chapter", { n: d.chapterId })} · ${chapterName(d.chapterId)}`;
    title.textContent = titleText;
    root.setAttribute("aria-label", titleText);
    let html = "";
    if (d.gold) html += resCard("gold", d.gold);
    if (d.crystal) html += resCard("crystal", d.crystal);
    if (d.shard) html += resCard("shard", d.shard);
    if (d.itemRarity) html += itemCard(d.itemRarity, d.item);
    list.innerHTML = html;
    note.textContent = d.itemRarity ? t("stage.msBag") : "";
    note.hidden = !d.itemRarity;
    ok.textContent = t("stage.msOk");
    root.classList.remove("out");
    root.classList.add("on");
    ok.focus({ preventScroll: true });
    playUi("confirm", 0.7);
    animateIn(d);
  }

  function animateIn(d: MilestoneRewardData): void {
    const { gold, crimson, paper } = JUICE_COLORS;
    seq.keep(popIn(box, 0, 420, 0.55));
    seq.keep(popIn(title, 90, 420, 0.4));
    const cards = Array.from(list.children) as HTMLElement[];
    if (reducedMotion()) return;
    seq.at(200, () => {
      ringAt(title, { color: gold, from: 20, to: 150, ms: 560, width: 3 });
      burstAt(title, { colors: [gold, crimson, paper], count: 26, speed: [140, 380], life: [0.45, 0.9], size: [1.8, 4], kinds: ["spark", "star", "dot"], radius: 40 });
    });
    cards.forEach((card, i) => {
      const at = CARD_START_MS + i * CARD_STEP_MS;
      seq.keep(popIn(card, at, 360, 0.4));
      const num = card.querySelector<HTMLElement>("b[data-n]");
      if (num) {
        const n = Number(num.dataset.n);
        stopCounts.push(countUp(num, n, { delay: at, ms: 650, fmt: (v) => `+${groupNumber(Math.round(v))}` }));
      }
      if (card.classList.contains("item") && d.itemRarity) {
        const r = d.itemRarity;
        seq.at(at + 220, () => {
          const orb = card.querySelector(".nst-camp-item");
          if (orb) fxReveal(orb, r, box);
          if (r === "epic") playUi("revealEpic", 0.6);
          else if (r === "legend") playUi("revealLegend", 0.7);
        });
      }
    });
    seq.keep(riseIn(note, CARD_START_MS + cards.length * CARD_STEP_MS, 300));
    seq.keep(riseIn(ok, CARD_START_MS + cards.length * CARD_STEP_MS + 60, 300));
  }

  function finish(): void {
    seq.cancel(true);
    for (const stop of stopCounts) stop();
    stopCounts = [];
  }

  function hide(): void {
    if (!open) return;
    open = false;
    finish();
    const cb = onClose;
    onClose = undefined;
    const done = (): void => {
      if (open) return;
      root.classList.remove("on", "out");
    };
    if (reducedMotion()) done();
    else {
      root.classList.add("out");
      window.setTimeout(done, 170);
    }
    cb?.();
  }

  function dismiss(): void {
    if (!open || performance.now() - openedAt < GUARD_MS) return;
    playUi("click", 0.5);
    hide();
  }

  const stop = (e: Event): void => e.stopPropagation();
  root.addEventListener("pointerdown", stop);
  root.addEventListener("pointerup", stop);
  root.addEventListener("wheel", stop, { passive: true });
  root.addEventListener("click", (e) => {
    e.stopPropagation();
    const el = e.target as HTMLElement;
    if (el === root || el.closest(".nst-msr-ok")) dismiss();
  });
  const onKey = (e: KeyboardEvent): void => {
    if (!open) return;
    if (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space" || e.code === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) dismiss();
      return;
    }
    if (e.code === "Tab") {
      e.preventDefault();
      ok.focus({ preventScroll: true });
    }
  };
  window.addEventListener("keydown", onKey, { capture: true });

  return {
    show,
    hide,
    isOpen: () => open,
    dispose(): void {
      hide();
      window.removeEventListener("keydown", onKey, { capture: true });
      root.remove();
    },
  };
}
