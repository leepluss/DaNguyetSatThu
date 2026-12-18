import "./rewardFx.css";
import type { RewardChoice } from "../sim/run/runState";
import { t } from "./i18n";
import { JUICE_COLORS, Sequence, burstAt, flyTo, popIn, punch, reducedMotion, ringAt, slam } from "./juice";
import { categoryLabel, escapeHtml, getRewardDef, levelDotsHtml, rewardDesc, rewardIconHtml, rewardName } from "./runText";

const UNLOCK_SEC = 1.5;
const DEAL_GAP_MS = 90;
const LEAVE_MS = 460;

export class RewardPanel {
  private readonly root: HTMLDivElement;
  private readonly title: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly cards: HTMLElement;
  private readonly seq = new Sequence();
  private readonly flyTarget: () => HTMLElement | null;
  private leaving = false;
  private shown = false;
  private chosen = -1;
  private chosenFor = 0;
  private offerKey = "";
  private doneKey = "";
  private count = 0;
  private last: { choices: readonly RewardChoice[]; owned: Readonly<Record<string, number>>; rare: boolean } | null = null;

  private readonly onChoose: (index: number) => void;

  constructor(parent: HTMLElement, onChoose: (index: number) => void, flyTarget: () => HTMLElement | null = () => null) {
    this.onChoose = onChoose;
    this.flyTarget = flyTarget;
    this.root = document.createElement("div");
    this.root.className = "nst-reward";
    this.root.innerHTML = `<div class="nst-reward-box"><div class="nst-reward-title"></div><div class="nst-reward-cards"></div><div class="nst-reward-hint"></div></div>`;
    this.title = this.root.querySelector(".nst-reward-title") as HTMLElement;
    this.hint = this.root.querySelector(".nst-reward-hint") as HTMLElement;
    this.cards = this.root.querySelector(".nst-reward-cards") as HTMLElement;
    const stop = (e: Event): void => e.stopPropagation();
    this.root.addEventListener("pointerdown", stop);
    this.root.addEventListener("pointerup", stop);
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    this.cards.addEventListener("click", (e) => {
      e.stopPropagation();
      const card = (e.target as HTMLElement).closest<HTMLElement>(".nst-rw-card");
      if (card) this.choose(Number(card.dataset.i));
    });
    parent.appendChild(this.root);
  }

  get visible(): boolean {
    return this.shown;
  }

  open(choices: readonly RewardChoice[], owned: Readonly<Record<string, number>>, rare: boolean): void {
    const key = keyOf(choices);
    if (this.shown && key === this.offerKey) return;
    this.endLeave();
    this.offerKey = key;
    this.doneKey = "";
    this.chosen = -1;
    this.count = choices.length;
    this.last = { choices, owned, rare };
    this.render();
    this.setShown(true);
    this.dealIn(rare);
  }

  relang(): void {
    if (!this.shown || !this.last) return;
    this.render();
    if (this.chosen >= 0) {
      this.cards.querySelectorAll<HTMLElement>(".nst-rw-card").forEach((c, n) => c.classList.toggle("picked", n === this.chosen));
    }
  }

  private render(): void {
    if (!this.last) return;
    const { choices, owned, rare } = this.last;
    this.title.textContent = rare ? t("run.reward.rareTitle") : t("run.reward.title");
    this.root.classList.toggle("rare", rare);
    let html = "";
    choices.forEach((c, i) => {
      const def = getRewardDef(c.rewardId);
      const cat = def?.category ?? "stat";
      const max = def?.maxLevel ?? 3;
      const have = Math.min(owned[c.rewardId] ?? 0, c.level);
      const instant = def?.instant === true;
      const lvl = instant
        ? `<span class="nst-rw-tag">${t("run.reward.instant")}</span>`
        : levelDotsHtml(have, c.level, max) + (have === 0 ? `<span class="nst-rw-tag">${t("run.reward.new")}</span>` : "");
      html += `<button type="button" class="nst-rw-card cat-${cat}" data-i="${i}">
        ${rare ? `<i class="nst-shine" aria-hidden="true" style="--jd:-${(i * 0.45).toFixed(2)}s"></i>` : ""}
        ${rewardIconHtml(c.rewardId)}
        <span class="nst-rw-name">${escapeHtml(rewardName(def, c.rewardId))}</span>
        <span class="nst-rw-cat">${categoryLabel(cat)}</span>
        <span class="nst-rw-lvrow">${lvl}</span>
        <span class="nst-rw-body">${
          have > 0 && !instant && have < c.level
            ? `<span class="nst-rw-was"><b>${t("run.reward.now")}</b> ${escapeHtml(rewardDesc(def, have))}</span><span class="nst-rw-arrow" aria-hidden="true">▼</span>`
            : ""
        }<span class="nst-rw-desc">${have > 0 && !instant && have < c.level ? `<b>${t("run.reward.next")}</b> ` : ""}${escapeHtml(rewardDesc(def, c.level))}</span></span>
        ${def?.requires && def.requires.length >= 2 ? `<span class="nst-rw-combo">${escapeHtml(t("run.reward.combo", { a: rewardName(getRewardDef(def.requires[0]!), def.requires[0]), b: rewardName(getRewardDef(def.requires[1]!), def.requires[1]) }))}</span>` : ""}
        ${rare && !instant && !def?.requires ? `<span class="nst-rw-rare">${t("run.reward.rareUp", { n: Math.max(1, c.level - have) })}</span>` : ""}
      </button>`;
    });
    this.cards.innerHTML = html;
    this.cards.style.setProperty("--n", String(Math.max(1, choices.length)));
    this.hint.innerHTML = `<span class="nst-rw-hint-key">${t("run.reward.hintKeys")}</span><span class="nst-rw-hint-touch">${t("run.reward.hintTouch")}</span>`;
  }

  close(): void {
    if (this.offerKey) this.doneKey = this.offerKey;
    const picked = this.chosen >= 0 ? this.cards.querySelector<HTMLElement>(`.nst-rw-card[data-i="${this.chosen}"]`) : null;
    this.chosen = -1;
    if (picked && this.shown && !reducedMotion()) this.leave(picked);
    else this.setShown(false);
  }

  reset(): void {
    this.endLeave();
    this.offerKey = "";
    this.doneKey = "";
    this.chosen = -1;
    this.setShown(false);
  }

  sync(offer: readonly RewardChoice[] | null, owned: Readonly<Record<string, number>>, rare: boolean, dt: number): void {
    if (offer && offer.length > 0) {
      const key = keyOf(offer);
      if (!this.shown && key !== this.doneKey) this.open(offer, owned, rare);
    } else if (this.shown) {
      this.close();
    }
    if (this.chosen >= 0) {
      this.chosenFor += dt;
      if (this.chosenFor >= UNLOCK_SEC) this.unlock();
    }
  }

  dispose(): void {
    this.seq.cancel(false);
    this.root.remove();
  }

  private choose(i: number): void {
    if (!this.shown || this.chosen >= 0 || !(i >= 0 && i < this.count)) return;
    this.chosen = i;
    this.chosenFor = 0;
    this.root.classList.add("locked");
    this.holdLayout(true);
    const list = Array.from(this.cards.querySelectorAll<HTMLElement>(".nst-rw-card"));
    list.forEach((c, n) => c.classList.toggle("picked", n === i));
    this.onChoose(i);
    this.pickFx(list, i);
  }

  private unlock(): void {
    this.chosen = -1;
    this.seq.cancel(false);
    this.root.classList.remove("locked");
    this.holdLayout(false);
    this.cards.querySelectorAll(".nst-rw-card.picked").forEach((c) => c.classList.remove("picked"));
  }

  private holdLayout(on: boolean): void {
    if (on) this.root.style.paddingTop = getComputedStyle(this.root).paddingTop;
    else this.root.style.removeProperty("padding-top");
  }

  private dealIn(rare: boolean): void {
    this.seq.cancel(false);
    if (reducedMotion()) return;
    const keep = (a: Animation | null): void => void this.seq.keep(a);
    if (rare) {
      keep(slam(this.title, { from: 1.9, ms: 380, delay: 60 }));
      this.seq.at(270, () => ringAt(this.title, { color: "#e9a13a", from: 20, to: 160, ms: 520, width: 3 }));
    } else {
      keep(popIn(this.title, 0, 300, 0.7));
    }
    const list = Array.from(this.cards.querySelectorAll<HTMLElement>(".nst-rw-card"));
    const mid = (list.length - 1) / 2;
    list.forEach((card, i) => {
      const delay = 80 + i * DEAL_GAP_MS;
      const tilt = (i - mid) * 7;
      keep(
        card.animate(
          [
            { translate: "0 70px", rotate: `${tilt}deg`, scale: "0.7", opacity: 0 },
            { translate: "0 -8px", rotate: `${-tilt * 0.2}deg`, scale: "1.03", opacity: 1, offset: 0.7 },
            { translate: "0 0", rotate: "0deg", scale: "1", opacity: 1 },
          ],
          { duration: 420, delay, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "backwards" },
        ),
      );
      const icon = card.querySelector(".nst-rw-icon");
      if (icon) keep(popIn(icon, delay + 220, 360, 0.3));
    });
  }

  private pickFx(list: HTMLElement[], i: number): void {
    if (reducedMotion()) return;
    const keep = (a: Animation | null): void => void this.seq.keep(a);
    const card = list[i];
    if (!card) return;
    const color = getComputedStyle(card).getPropertyValue("--cat").trim() || JUICE_COLORS.paper;
    keep(punch(card, { scale: 1.1, ms: 320 }));
    ringAt(card, { color, from: 30, to: 150, ms: 520, width: 3 });
    burstAt(card, { colors: [color, JUICE_COLORS.paper, JUICE_COLORS.gold], count: 26, speed: [160, 460], life: [0.4, 0.8], size: [2, 4.5], kinds: ["spark", "dot", "star"], radius: 40 });
    list.forEach((c, n) => {
      if (n === i) return;
      keep(
        c.animate(
          [
            { translate: "0 0", rotate: "0deg", opacity: 0.32 },
            { translate: "0 46px", rotate: `${n < i ? -8 : 8}deg`, opacity: 0 },
          ],
          { duration: 380, easing: "cubic-bezier(0.55, 0, 0.9, 0.4)", fill: "forwards" },
        ),
      );
    });
  }

  private leave(card: HTMLElement): void {
    this.leaving = true;
    this.shown = false;
    this.root.classList.add("leaving");
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    const icon = card.querySelector(".nst-rw-icon");
    const color = getComputedStyle(card).getPropertyValue("--cat").trim() || JUICE_COLORS.paper;
    this.seq.at(70, () => {
      if (!icon) return;
      const target = this.flyTarget();
      flyTo(icon, target, {
        color,
        ms: 540,
        done: () => {
          if (!target || !target.isConnected) return;
          punch(target, { scale: 1.35, ms: 380 });
          ringAt(target, { color, from: 10, to: 46, ms: 420, width: 2.5 });
        },
      });
    });
    this.seq.keep(this.root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: LEAVE_MS - 300, easing: "ease-in", fill: "forwards" }));
    this.seq.at(LEAVE_MS, () => this.endLeave());
  }

  private endLeave(): void {
    if (!this.leaving) return;
    this.leaving = false;
    this.seq.cancel(false);
    this.root.classList.remove("on", "leaving", "locked");
    this.holdLayout(false);
  }

  private setShown(on: boolean): void {
    if (!on) {
      this.root.classList.remove("locked");
      this.holdLayout(false);
    }
    if (on === this.shown) return;
    this.shown = on;
    this.root.classList.toggle("on", on);
    if (!on && this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  }
}

function keyOf(choices: readonly RewardChoice[]): string {
  return choices.map((c) => `${c.rewardId}:${c.level}`).join("|");
}
