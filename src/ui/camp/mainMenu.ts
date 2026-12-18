import "./mainMenu.css";
import { playUi } from "../../audio/index";
import { onLangChange, registerStrings, t } from "../i18n";
import { sealArt } from "../icons";
import { confirmQuit } from "./confirmPopup";
import type { ConfirmPopup } from "./confirmPopup";

export interface MainMenu {
  show(): void;
  hide(): void;
  isOpen(): boolean;
  dispose(): void;
}

export interface MainMenuOptions {
  hasSave(): boolean;
  blocked(): boolean;
  onStart(): void;
  onOpen(name: "settings" | "coop"): void;
}

const EMBERS = 18;
const SLIDES: readonly { file: string; pos: string }[] = [
  { file: "prologue", pos: "62% 30%" },
  { file: "ch1_intro", pos: "55% 40%" },
  { file: "ch1_outro", pos: "40% 35%" },
  { file: "ch2_intro", pos: "70% 40%" },
  { file: "ch2_outro", pos: "55% 35%" },
  { file: "ch3_intro", pos: "45% 40%" },
  { file: "ch3_outro", pos: "65% 35%" },
];
const SLIDE_HOLD_MS = 7000;
const SLIDE_FADE_MS = 1800;

interface Slideshow {
  start(): void;
  stop(): void;
}

function createSlideshow(layers: HTMLElement[], url: (file: string) => string): Slideshow {
  const loaded = new Map<number, Promise<boolean>>();
  let shown = 0;
  let front = 0;
  let timer = 0;
  let running = false;
  let gen = 0;

  const load = (k: number): Promise<boolean> => {
    let p = loaded.get(k);
    if (!p) {
      const img = new Image();
      img.decoding = "async";
      img.src = url(SLIDES[k]!.file);
      p = img.decode().then(() => true, () => false);
      loaded.set(k, p);
    }
    return p;
  };

  const paint = (layer: HTMLElement, k: number): void => {
    const s = SLIDES[k]!;
    layer.style.backgroundImage = `url("${url(s.file)}")`;
    layer.style.backgroundPosition = s.pos;
  };

  const schedule = (): void => {
    window.clearTimeout(timer);
    if (running) timer = window.setTimeout(() => void advance(), SLIDE_HOLD_MS);
  };

  async function advance(): Promise<void> {
    const my = gen;
    let next = (shown + 1) % SLIDES.length;
    for (let tries = 0; tries < SLIDES.length - 1 && !(await load(next)); tries++) {
      if (my !== gen) return;
      next = (next + 1) % SLIDES.length;
    }
    if (my !== gen || !running || next === shown) return schedule();
    const back = 1 - front;
    paint(layers[back]!, next);
    layers[back]!.classList.add("on");
    layers[front]!.classList.remove("on");
    front = back;
    shown = next;
    void load((next + 1) % SLIDES.length);
    schedule();
  }

  paint(layers[0]!, 0);
  layers[0]!.classList.add("on");
  void load(0);

  return {
    start(): void {
      if (running) return;
      running = true;
      gen++;
      void load((shown + 1) % SLIDES.length);
      schedule();
    },
    stop(): void {
      running = false;
      gen++;
      window.clearTimeout(timer);
    },
  };
}

function isDesktopApp(): boolean {
  return typeof navigator !== "undefined" && /\bElectron\//.test(navigator.userAgent);
}

export function createMainMenu(parent: HTMLElement, before: Node | null, opts: MainMenuOptions): MainMenu {
  const el = document.createElement("div");
  el.className = "nst-mm";
  let embers = "";
  for (let i = 0; i < EMBERS; i++) {
    const x = ((i * 37) % 100) + ((i * 13) % 7) / 7;
    const d = 7 + ((i * 29) % 9);
    const w = -((i * 17) % 11);
    const s = 2 + ((i * 7) % 3);
    const dx = ((i % 5) - 2) * 26;
    embers += `<i class="nst-mm-ember" style="--x:${x.toFixed(1)}%;--d:${d}s;--w:${w}s;--s:${s}px;--dx:${dx}px"></i>`;
  }
  const quit = isDesktopApp();
  el.innerHTML = `<div class="nst-mm-sky" aria-hidden="true"><i class="nst-mm-art"></i><i class="nst-mm-art"></i><i class="nst-mm-glow"></i><i class="nst-mm-shade"></i><i class="nst-mm-fog"></i><i class="nst-mm-fog b"></i>${embers}</div>
    <div class="nst-mm-center">
      <div class="nst-mm-logo">
        <span class="nst-mm-emblem">${sealArt("sigil")}</span>
        <h1 class="nst-mm-title"><span class="a">Dạ Nguyệt</span><span class="b">Sát Thủ</span></h1>
        <div class="nst-mm-tag"><i></i><span data-t="mm.tag"></span><i></i></div>
      </div>
      <nav class="nst-mm-menu">
        <button type="button" class="nst-mm-btn main" data-act="start"><span class="nst-mm-start"></span></button>
        <button type="button" class="nst-mm-btn" data-act="coop"><span data-t="mm.coop"></span></button>
        <button type="button" class="nst-mm-btn" data-act="settings"><span data-t="mm.settings"></span></button>
        ${quit ? `<button type="button" class="nst-mm-btn" data-act="quit"><span data-t="mm.quit"></span></button>` : ""}
      </nav>
    </div>
    <div class="nst-mm-foot" data-t="mm.hint"></div>`;
  const base = import.meta.env?.BASE_URL ?? "/";
  el.style.setProperty("--mm-fade", `${SLIDE_FADE_MS}ms`);
  parent.insertBefore(el, before);
  const slides = createSlideshow([...el.querySelectorAll<HTMLElement>(".nst-mm-art")], (file) => `${base}assets/story/${file}.webp`);
  const startLabel = el.querySelector(".nst-mm-start") as HTMLElement;
  let open = false;
  let hideTimer = 0;
  let pop: ConfirmPopup | null = null;

  function relang(): void {
    el.querySelectorAll<HTMLElement>("[data-t]").forEach((n) => (n.textContent = t(n.dataset.t!)));
    startLabel.textContent = t(opts.hasSave() ? "mm.continue" : "mm.start");
    const q = el.querySelector<HTMLElement>('[data-act="quit"] span');
    if (q) q.textContent = t("mm.quit");
  }

  function start(): void {
    if (!open) return;
    playUi("click", 0.6);
    opts.onStart();
  }

  el.addEventListener("pointerdown", (e) => e.stopPropagation());
  el.addEventListener("pointerup", (e) => e.stopPropagation());
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
    if (!act) return;
    if (act === "start") return start();
    if (act === "quit") {
      playUi("click", 0.5);
      if (!pop?.isOpen()) pop = confirmQuit(el, () => el.querySelector<HTMLElement>('[data-act="quit"]')?.focus({ preventScroll: true }));
      return;
    }
    playUi("click", 0.5);
    opts.onOpen(act === "coop" ? "coop" : "settings");
  });

  const onKey = (e: KeyboardEvent): void => {
    if (!open || opts.blocked()) return;
    if (pop?.isOpen()) {
      if (e.code === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        pop.close();
      }
      return;
    }
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) {
        playUi("click", 0.5);
        opts.onOpen("settings");
      }
      return;
    }
    const btns = [...el.querySelectorAll<HTMLButtonElement>(".nst-mm-btn")];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (e.code === "ArrowDown" || e.code === "ArrowUp") {
      e.preventDefault();
      const n = btns.length;
      const next = i < 0 ? 0 : (i + (e.code === "ArrowDown" ? 1 : n - 1)) % n;
      btns[next]?.focus();
      return;
    }
    if ((e.code === "Enter" || e.code === "NumpadEnter") && i < 0) {
      e.preventDefault();
      e.stopImmediatePropagation();
      start();
    }
  };
  window.addEventListener("keydown", onKey, { capture: true });
  const offLang = onLangChange(relang);
  relang();

  return {
    show(): void {
      window.clearTimeout(hideTimer);
      relang();
      open = true;
      el.classList.remove("out");
      el.classList.add("on");
      slides.start();
    },
    hide(): void {
      if (!open) return;
      pop?.close();
      open = false;
      slides.stop();
      el.classList.add("out");
      if (el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      hideTimer = window.setTimeout(() => el.classList.remove("on", "out"), 520);
    },
    isOpen: () => open,
    dispose(): void {
      slides.stop();
      window.clearTimeout(hideTimer);
      window.removeEventListener("keydown", onKey, { capture: true });
      offLang();
      el.remove();
    },
  };
}

registerStrings("vi", {
  "mm.start": "Bắt đầu",
  "mm.continue": "Tiếp tục",
  "mm.coop": "Đồng hành",
  "mm.settings": "Cài đặt",
  "mm.quit": "Thoát game",
  "mm.quitArm": "Bấm lần nữa để thoát",
  "mm.tag": "Khi huyết nguyệt lên, kẻ săn đêm thức giấc",
  "mm.hint": "Nhấn Enter để bắt đầu · Esc để mở Cài đặt",
});

registerStrings("en", {
  "mm.start": "Start",
  "mm.continue": "Continue",
  "mm.coop": "Co-op",
  "mm.settings": "Settings",
  "mm.quit": "Quit game",
  "mm.quitArm": "Press again to quit",
  "mm.tag": "When the blood moon rises, the night hunter wakes",
  "mm.hint": "Press Enter to begin · Esc for Settings",
});
