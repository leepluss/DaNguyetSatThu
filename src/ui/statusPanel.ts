import type { PlayerEntity } from "../sim/core/entity";
import { t } from "./i18n";
import { mountHeroAvatar } from "./storyText";

const FLASH_HEAL_FRAC = 0.03;
const GLOW_HOLD_SEC = 0.6;

export class StatusPanel {
  readonly root: HTMLDivElement;
  private readonly hpBox: HTMLElement;
  private readonly hpFill: HTMLElement;
  private readonly hpLag: HTMLElement;
  private readonly hpRally: HTMLElement;
  private readonly hpText: HTMLElement;
  private readonly waveEl: HTMLElement;
  private readonly crest: HTMLElement;
  private waveText = "";
  private hp = -1;
  private maxHp = -1;
  private lag = 1;
  private lagHold = 0;
  private lagWritten = -1;
  private rallyWritten = -1;
  private glow = 0;
  low = false;
  private waveKey = "";

  constructor(parent: HTMLElement) {
    const root = document.createElement("div");
    root.className = "nst-status";
    root.innerHTML = `
      <div class="nst-crest"><span class="nst-crest-text"></span></div>
      <div class="nst-bars">
        <div class="nst-hp"><i class="nst-hp-lag"></i><i class="nst-hp-rally"></i><i class="nst-hp-fill"></i><span class="nst-hp-text"></span></div>
        <div class="nst-wave"></div>
      </div>`;
    parent.appendChild(root);
    this.root = root;
    this.hpBox = root.querySelector(".nst-hp") as HTMLElement;
    this.hpFill = root.querySelector(".nst-hp-fill") as HTMLElement;
    this.hpLag = root.querySelector(".nst-hp-lag") as HTMLElement;
    this.hpRally = root.querySelector(".nst-hp-rally") as HTMLElement;
    this.hpText = root.querySelector(".nst-hp-text") as HTMLElement;
    this.waveEl = root.querySelector(".nst-wave") as HTMLElement;
    this.crest = root.querySelector(".nst-crest-text") as HTMLElement;
    mountHeroAvatar(root.querySelector(".nst-crest") as HTMLElement);
    this.relang();
  }

  relang(): void {
    this.crest.innerHTML = t("hud.crest");
    this.root.setAttribute("aria-label", t("hud.name"));
    if (this.waveKey) {
      const [i, n] = this.waveKey.split("/").map(Number);
      this.waveKey = "";
      this.setWave(i ?? 0, n ?? 0);
    } else if (this.waveText) {
      this.waveEl.textContent = t(this.waveText);
    }
  }

  update(p: PlayerEntity | undefined, dt: number): number {
    if (!p) return 0;
    const hp = Math.max(0, p.hp);
    const max = Math.max(1, p.maxHp);
    const frac = Math.min(1, hp / max);
    let lost = 0;
    if (hp !== this.hp || max !== this.maxHp) {
      if (this.hp >= 0 && hp < this.hp && max === this.maxHp) {
        lost = this.hp - hp;
        this.lagHold = 0.45;
      } else {
        if (this.hp >= 0 && hp > this.hp && hp > 0) {
          if (hp - this.hp >= max * FLASH_HEAL_FRAC) {
            this.hpBox.animate([{ filter: "brightness(1.9)" }, { filter: "none" }], { duration: 380, easing: "ease-out" });
          } else {
            if (this.glow <= 0) this.hpBox.classList.add("mend");
            this.glow = GLOW_HOLD_SEC;
          }
        }
        this.lag = frac;
      }
      this.hp = hp;
      this.maxHp = max;
      this.hpFill.style.clipPath = `inset(0 ${((1 - frac) * 100).toFixed(2)}% 0 0)`;
      if (lost > 0) {
        const a = Math.min(5, 1.6 + (lost / max) * 22);
        this.hpBox.animate(
          [{ translate: "0 0" }, { translate: `${-a}px ${a * 0.3}px` }, { translate: `${a * 0.8}px ${-a * 0.25}px` }, { translate: `${-a * 0.45}px 0` }, { translate: "0 0" }],
          { duration: 260, easing: "ease-out" },
        );
      }
      this.hpText.textContent = `${Math.ceil(hp)} / ${Math.round(max)}`;
      const low = frac <= 0.3 && hp > 0;
      if (low !== this.low) {
        this.low = low;
        this.hpBox.classList.toggle("low", low);
      }
    }
    if (this.lag > frac) {
      if (this.lagHold > 0) this.lagHold -= dt;
      else this.lag = Math.max(frac, this.lag - dt * 0.8);
    } else {
      this.lag = frac;
    }
    const q = Math.round(this.lag * 1000);
    if (q !== this.lagWritten) {
      this.lagWritten = q;
      this.hpLag.style.transform = `scaleX(${(q / 1000).toFixed(3)})`;
    }
    const rally = hp > 0 && p.rallyHp > 0 ? p.rallyHp : 0;
    const r = rally > 0 ? Math.round(Math.min(1, (hp + rally) / max) * 1000) : 0;
    if (r !== this.rallyWritten) {
      this.rallyWritten = r;
      this.hpRally.style.transform = `scaleX(${(r / 1000).toFixed(3)})`;
      this.hpBox.classList.toggle("rally", r > 0);
    }
    if (this.glow > 0) {
      this.glow -= dt;
      if (this.glow <= 0) this.hpBox.classList.remove("mend");
    }
    return lost;
  }

  setWave(index: number, total: number): void {
    const key = `${index}/${total}`;
    if (key === this.waveKey) return;
    this.waveKey = key;
    this.waveText = "";
    this.waveEl.innerHTML = total > 0 ? t("hud.wave", { n: Math.min(index + 1, total), total }) : "";
  }

  clearWave(textKey = ""): void {
    this.waveKey = "";
    this.waveText = textKey;
    this.waveEl.textContent = textKey ? t(textKey) : "";
  }
}
