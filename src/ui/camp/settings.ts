import "./settings.css";
import { displayHz } from "../../game/frameRate";
import {
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  BRIGHTNESS_STEP,
  CAMERA_MOTION_SETTINGS,
  WARN_COLOR_SETTINGS,
} from "../../meta/types";
import type { CameraMotionSetting, FpsCap, Lang, QualitySetting, Settings, WarnColor } from "../../meta/types";
import { healSave } from "../../meta/save";
import { decodeSaveCode } from "../../meta/saveCode";
import { canScan, mountQr, startQrScan } from "../../net/qr";
import type { QrScanner } from "../../net/qr";
import { resolveCameraMotion } from "../../render/cameraMotion";
import { coarsePointerOnly } from "../../render/quality";
import { pickTextFile, saveFileName, saveTextFile } from "./saveFile";
import { reducedMotion } from "../juice";
import { onLangChange, t } from "../i18n";
import { TUTORIAL_STAGE } from "../../data/stages";
import "../tutorial/strings";
import { CAMP_ICONS } from "./campIcons";
import { TOUCH_ROWS, esc, progressTiles } from "./settingsExtra";
import { createKeyRebind } from "./keyRebind";
import { CAMP_HOTKEYS, CAMP_HOTKEY_ROWS } from "./campKeys";
import { confirmQuit } from "./confirmPopup";
import type { ConfirmPopup } from "./confirmPopup";
import { campKeysHtml, createHudLayoutEditor } from "./hudLayoutEditor";
import { createScreenFrame, setText } from "./screenFrame";
import { createSettingsSide } from "./settingsSide";
import type { Toast } from "./toast";
import type { CampScreen, CampScreenDeps } from "./types";

export interface SettingsOptions {
  inRun: boolean;
  toast: Toast;
}

const QUALITIES: readonly QualitySetting[] = ["auto", "low", "mid", "high"];
const FPS_CAPS: readonly FpsCap[] = [0, 60, 30];
const LANGS: readonly { id: Lang; label: string }[] = [
  { id: "vi", label: "Tiếng Việt" },
  { id: "en", label: "English" },
];
const ARM_MS = 3500;
const PCT_SLIDERS = [
  { key: "brightness", min: Math.round(BRIGHTNESS_MIN * 100), max: Math.round(BRIGHTNESS_MAX * 100), step: Math.round(BRIGHTNESS_STEP * 100) },
] as const;
type PctKey = (typeof PCT_SLIDERS)[number]["key"];

function pctSlider(key: PctKey): string {
  const s = PCT_SLIDERS.find((x) => x.key === key)!;
  return `<div class="nst-set-row nst-set-slider"><span class="nst-set-name" data-t="set.${key}"></span>
            <input type="range" min="${s.min}" max="${s.max}" step="${s.step}" data-k="${key}"><b data-v="${key}"></b></div>
          <div class="nst-set-note" data-t="set.${key}Note"></div>`;
}

type View = "main" | "export" | "import";
const TABS = ["audio", "gfx", "lang", "ctrl", "save"] as const;
type Tab = (typeof TABS)[number];

function isDesktopApp(): boolean {
  return typeof navigator !== "undefined" && /\bElectron\//.test(navigator.userAgent);
}
const SWITCHES = [
  { key: "vibration", label: "set.vibration" },
  { key: "showStats", label: "set.showStats" },
] as const;

export function createSettingsScreen(deps: CampScreenDeps, opts: SettingsOptions): CampScreen {
  const { ctx } = deps;
  const meta = ctx.meta;
  const toast = opts.toast;
  const f = createScreenFrame(deps.host, `nst-set${opts.inRun ? " in-run" : ""}`, () => deps.requestClose());
  const panel = document.createElement("div");
  panel.className = "nst-set-panel";
  panel.append(f.head, f.body);
  f.root.append(panel);
  const side = opts.inRun ? null : createSettingsSide(f.root, panel, meta);
  f.root.addEventListener("click", (e) => {
    if (e.target === f.root && view === "main") deps.requestClose();
  });
  const confirm = document.createElement("div");
  confirm.className = "nst-set-confirm";
  confirm.innerHTML = `<div class="nst-set-cbox" role="alertdialog" aria-modal="true">
      <span class="nst-set-cicon">${CAMP_ICONS.camp}</span>
      <div class="nst-set-ctitle" data-t="set.leaveTitle"></div>
      <p class="nst-set-ctext" data-t="set.leaveNote"></p>
      <div class="nst-set-cbtns">
        <button type="button" class="nst-camp-btn ghost" data-c="no"><span data-t="set.leaveStay"></span></button>
        <button type="button" class="nst-camp-btn danger" data-c="yes">${CAMP_ICONS.camp}<span data-t="set.leave"></span></button>
      </div>
    </div>`;
  if (opts.inRun) f.root.append(confirm);
  const setConfirm = (on: boolean): void => {
    confirm.querySelectorAll<HTMLElement>("[data-t]").forEach((el) => setText(el, t(el.dataset.t!)));
    confirm.classList.toggle("on", on);
    panel.inert = on;
    if (on) confirm.querySelector<HTMLElement>('[data-c="no"]')?.focus({ preventScroll: true });
  };
  confirm.addEventListener("click", (e) => {
    e.stopPropagation();
    const c = (e.target as HTMLElement).closest<HTMLElement>("[data-c]")?.dataset.c;
    if (c === "yes") {
      setConfirm(false);
      deps.requestClose();
      ctx.actions.returnToCamp();
      return;
    }
    if (c === "no" || e.target === confirm) setConfirm(false);
  });
  const tabs = TABS.filter((id) => !(opts.inRun && id === "save"));
  let tab: Tab = "audio";
  f.body.innerHTML = `<div class="nst-set-tabs" role="tablist">${tabs
    .map((id) => `<button type="button" role="tab" class="nst-set-tab" data-tabid="${id}"><span data-t="set.tab.${id}"></span></button>`)
    .join("")}</div>
    <div class="nst-set-main nst-camp-scroll" data-tab="audio">
        <div class="nst-set-card nst-set-pane" data-pane="audio">
          <div class="nst-set-row nst-set-slider"><span class="nst-set-name" data-t="set.sfx"></span>
            <input type="range" min="0" max="100" step="1" data-k="sfxVolume"><b data-v="sfxVolume"></b></div>
          <div class="nst-set-row nst-set-slider"><span class="nst-set-name" data-t="set.music"></span>
            <input type="range" min="0" max="100" step="1" data-k="musicVolume"><b data-v="musicVolume"></b></div>
          <div class="nst-set-row nst-set-toggle"><span class="nst-set-name" data-t="set.vibration"></span>
            <button type="button" class="nst-camp-switch" data-k="vibration" role="switch"></button></div>
        </div>
        <div class="nst-set-card nst-set-pane nst-set-tut" data-pane="ctrl">
          <div class="nst-set-label" data-t="set.runKeys"></div>
          <div class="nst-set-keys"></div>
          <div class="nst-set-campwrap"><div class="nst-set-label" data-t="set.campKeys"></div><div class="nst-set-keys nst-set-campkeys"></div></div>
          <div class="nst-set-hlhost"></div>
          <div class="nst-set-tutrow"><div class="nst-set-note" data-t="set.tutorialNote"></div>
          <button type="button" class="nst-camp-btn ghost small" data-act="tutorial">${CAMP_ICONS.play}<span data-t="set.tutorialReplay"></span></button></div>
        </div>
        ${opts.inRun ? "" : `<div class="nst-set-card nst-set-pane nst-set-save" data-pane="save">
          <div class="nst-set-label" data-t="set.progTitle"></div>
          <div class="nst-set-prog"></div>
          <div class="nst-set-btns">
            <button type="button" class="nst-camp-btn ghost small" data-act="export">${CAMP_ICONS.export}<span data-t="set.export"></span></button>
            <button type="button" class="nst-camp-btn ghost small" data-act="import">${CAMP_ICONS.import}<span data-t="set.import"></span></button>
          </div>
          <div class="nst-set-danger">
            <div class="nst-set-note" data-t="set.resetNote"></div>
            <button type="button" class="nst-camp-btn danger small" data-act="reset">${CAMP_ICONS.trash}<span class="nst-set-reset"></span></button>
          </div>
        ${isDesktopApp() ? `<div class="nst-set-quit">
          <div class="nst-set-note" data-t="set.quitNote"></div>
          <button type="button" class="nst-camp-btn ghost small" data-act="quit">${CAMP_ICONS.close}<span data-t="set.quit"></span></button>
        </div>` : ""}</div>`}
        <div class="nst-set-card nst-set-pane" data-pane="gfx">
          ${pctSlider("brightness")}
          <div class="nst-camp-label" data-t="set.quality"></div>
          <div class="nst-camp-seg" data-seg="quality">${QUALITIES.map((q) => `<button type="button" data-val="${q}" data-t="set.q.${q}"></button>`).join("")}</div>
          <div class="nst-set-qdesc"></div>
          <div class="nst-camp-label" data-t="set.fps"></div>
          <div class="nst-camp-seg" data-seg="fps">${FPS_CAPS.map((v) => `<button type="button" data-val="${v}" data-t="set.fps.${v}"></button>`).join("")}</div>
          <div class="nst-set-qdesc nst-set-fpsdesc"></div>
          <div class="nst-camp-label" data-t="set.motion"></div>
          <div class="nst-camp-seg" data-seg="motion">${CAMERA_MOTION_SETTINGS.map((m) => `<button type="button" data-val="${m}" data-t="set.motion.${m}"></button>`).join("")}</div>
          <div class="nst-set-qdesc nst-set-motiondesc"></div>
          <div class="nst-camp-label" data-t="set.warn"></div>
          <div class="nst-camp-seg" data-seg="warn">${WARN_COLOR_SETTINGS.map((c) => `<button type="button" data-val="${c}"><i class="nst-set-swatch ${c}" aria-hidden="true"></i><span data-t="set.warn.${c}"></span></button>`).join("")}</div>
          <div class="nst-set-qdesc nst-set-warndesc"></div>
          <div class="nst-set-row nst-set-toggle"><span class="nst-set-name" data-t="set.showStats"></span>
            <button type="button" class="nst-camp-switch" data-k="showStats" role="switch"></button></div>
        </div>
        <div class="nst-set-card nst-set-pane" data-pane="lang">
          <div class="nst-camp-seg nst-set-langs" data-seg="lang">${LANGS.map((l) => `<button type="button" data-val="${l.id}" lang="${l.id}">${l.label}</button>`).join("")}</div>
        </div>
    </div>
    ${opts.inRun ? `<div class="nst-set-runbar">
      <div class="nst-set-leave">
        <button type="button" class="nst-camp-btn danger small" data-act="leave">${CAMP_ICONS.camp}<span data-t="set.leave"></span></button>
      </div>
      <button type="button" class="nst-camp-btn nst-set-resume" data-act="resume">${CAMP_ICONS.play}<span data-t="set.resume"></span><kbd>Esc</kbd></button>
    </div>` : ""}
    <div class="nst-camp-card nst-set-sub">
      <div class="nst-set-qrbox">
        <div class="nst-set-qr"></div>
        <span class="nst-set-qrcap"></span>
        <div class="nst-set-cam">
          <button type="button" class="nst-set-camidle" data-act="scan">${CAMP_ICONS.scan}<span data-t="set.scan"></span><small data-t="set.scanHow"></small></button>
          <i class="nst-set-camframe"></i>
        </div>
      </div>
      <div class="nst-set-subcol">
        <div class="nst-camp-card-title nst-set-subtitle"></div>
        <div class="nst-set-note nst-set-subhint"></div>
        <textarea class="nst-set-text" spellcheck="false" autocomplete="off"></textarea>
        <div class="nst-set-subinfo"></div>
        <div class="nst-set-suberr"></div>
        <div class="nst-set-btns">
          <button type="button" class="nst-camp-btn ghost small" data-act="back">${CAMP_ICONS.back}<span data-t="set.back"></span></button>
          <button type="button" class="nst-camp-btn ghost small" data-act="copy">${CAMP_ICONS.copy}<span data-t="set.copy"></span></button>
          <button type="button" class="nst-camp-btn small" data-act="saveFile">${CAMP_ICONS.file}<span data-t="set.saveFile"></span></button>
          <button type="button" class="nst-camp-btn ghost small" data-act="openFile">${CAMP_ICONS.file}<span data-t="set.openFile"></span></button>
          <button type="button" class="nst-camp-btn ghost small" data-act="paste">${CAMP_ICONS.paste}<span data-t="set.paste"></span></button>
          <button type="button" class="nst-camp-btn small" data-act="doImport">${CAMP_ICONS.import}<span data-t="set.importGo"></span></button>
        </div>
      </div>
    </div>`;
  const q = <T extends HTMLElement>(sel: string): T => f.body.querySelector(sel) as T;
  const layoutEd = createHudLayoutEditor({ getScale: () => meta.data.settings.touchScale, setScale: (v) => set("touchScale", v) });
  q<HTMLElement>(".nst-set-hlhost").appendChild(layoutEd.root);
  const text = q<HTMLTextAreaElement>(".nst-set-text");
  const subErr = q<HTMLElement>(".nst-set-suberr");
  const subInfo = q<HTMLElement>(".nst-set-subinfo");
  const qrEl = q<HTMLElement>(".nst-set-qr");
  const qrCap = q<HTMLElement>(".nst-set-qrcap");
  const cam = q<HTMLElement>(".nst-set-cam");
  let view: View = "main";
  let seq = 0;
  let peekSeq = 0;
  let peekTimer = 0;
  let code = "";
  let scanner: QrScanner | null = null;
  let busy = false;
  let resetArm = 0;
  let quitArm = 0;
  let quitPop: ConfirmPopup | null = null;
  let armTimer = 0;

  function relang(): void {
    setText(f.kicker, t(opts.inRun ? "set.kickerRun" : "set.kicker"));
    setText(f.title, view === "main" ? t("set.title") : t(view === "export" ? "set.exportTitle" : "set.importTitle"));
    f.close.setAttribute("aria-label", t("set.back"));
    f.body.querySelectorAll<HTMLElement>("[data-t]").forEach((el) => setText(el, t(el.dataset.t!)));
    setText(q(".nst-set-subtitle"), t(view === "export" ? "set.exportTitle" : "set.importTitle"));
    setText(q(".nst-set-subhint"), t(view === "export" ? "set.exportHint" : "set.importHint"));
    text.placeholder = view === "import" ? "NST2.…" : "";
    renderSub();
    renderArm();
    layoutEd.relang();
    campHtml = "";
    sync();
  }

  function setTab(id: Tab): void {
    tab = id;
    rebind.cancel();
    const main = q<HTMLElement>(".nst-set-main");
    main.dataset.tab = id;
    main.scrollTop = 0;
    f.body.querySelectorAll<HTMLElement>(".nst-set-tab").forEach((b) => {
      const on = b.dataset.tabid === id;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", String(on));
    });
  }

  function renderArm(): void {
    const reset = f.body.querySelector<HTMLElement>(".nst-set-reset");
    if (reset) setText(reset, t(resetArm === 0 ? "set.reset" : resetArm === 1 ? "set.resetArm1" : "set.resetArm2"));
    f.body.querySelector('[data-act="reset"]')?.classList.toggle("armed", resetArm > 0);
    const quit = f.body.querySelector<HTMLElement>('[data-act="quit"]');
    if (quit) {
      setText(quit.querySelector("span") as HTMLElement, t(quitArm === 0 ? "set.quit" : "set.quitArm"));
      quit.classList.toggle("armed", quitArm > 0);
      quit.classList.toggle("danger", quitArm > 0);
      quit.classList.toggle("ghost", quitArm === 0);
    }
  }

  function sync(): void {
    const s = meta.data.settings;
    for (const key of ["sfxVolume", "musicVolume"] as const) {
      const v = Math.round(s[key] * 100);
      const input = q<HTMLInputElement>(`input[data-k="${key}"]`);
      if (document.activeElement !== input && input.value !== String(v)) input.value = String(v);
      input.style.setProperty("--fill", `${v}%`);
      setText(q(`[data-v="${key}"]`), String(v));
    }
    for (const sl of PCT_SLIDERS) {
      const v = Math.round(s[sl.key] * 100);
      const input = q<HTMLInputElement>(`input[data-k="${sl.key}"]`);
      if (document.activeElement !== input && input.value !== String(v)) input.value = String(v);
      input.style.setProperty("--fill", `${((v - sl.min) / (sl.max - sl.min)) * 100}%`);
      setText(q(`[data-v="${sl.key}"]`), `${v}%`);
    }
    for (const { key, label } of SWITCHES) {
      const sw = q<HTMLButtonElement>(`[data-k="${key}"]`);
      sw.classList.toggle("on", s[key]);
      sw.setAttribute("aria-checked", String(s[key]));
      sw.setAttribute("aria-label", t(label));
    }
    f.body.querySelectorAll<HTMLElement>('[data-seg="quality"] button').forEach((b) => b.classList.toggle("on", b.dataset.val === s.quality));
    f.body.querySelectorAll<HTMLElement>('[data-seg="lang"] button').forEach((b) => b.classList.toggle("on", b.dataset.val === s.lang));
    setText(q(".nst-set-qdesc"), qualityDesc(s.quality));
    f.body.querySelectorAll<HTMLElement>('[data-seg="fps"] button').forEach((b) => b.classList.toggle("on", Number(b.dataset.val) === s.fpsCap));
    const hz = displayHz();
    let fps = t(`set.fpsNote${s.fpsCap}`);
    if (hz > 0) fps += ` ${t("set.fpsNote", { hz })}`;
    if (hz > 0 && hz <= 65 && s.fpsCap === 0) fps += ` ${t("set.fpsLow")}`;
    setText(q(".nst-set-fpsdesc"), fps);
    f.body.querySelectorAll<HTMLElement>('[data-seg="motion"] button').forEach((b) => b.classList.toggle("on", b.dataset.val === s.cameraMotion));
    setText(q(".nst-set-motiondesc"), motionDesc(s.cameraMotion));
    f.body.querySelectorAll<HTMLElement>('[data-seg="warn"] button').forEach((b) => b.classList.toggle("on", b.dataset.val === s.warnColor));
    setText(q(".nst-set-warndesc"), t(`set.warn.${s.warnColor}Desc`));
    renderExtras();
  }

  let keysHtml = "";
  const rebind = createKeyRebind();
  let progHtml = "";
  let campHtml = "";
  function renderExtras(): void {
    layoutEd.sync();
    const campWrap = q<HTMLElement>(".nst-set-campwrap");
    campWrap.hidden = coarsePointerOnly();
    const ch = campKeysHtml(CAMP_HOTKEY_ROWS.map(([s, label]) => [CAMP_HOTKEYS[s]?.label ?? "", label] as const));
    if (ch !== campHtml) {
      campHtml = ch;
      q<HTMLElement>(".nst-set-campkeys").innerHTML = ch;
    }
    const keys = q<HTMLElement>(".nst-set-keys");
    const touch = coarsePointerOnly();
    if (touch) {
      rebind.cancel();
      const kh = TOUCH_ROWS.map(([k, d]) => `<div><kbd>${esc(t(k))}</kbd> ${esc(t(d))}</div>`).join("");
      if (kh !== keysHtml || rebind.el.isConnected) {
        keysHtml = kh;
        keys.innerHTML = kh;
      }
    } else if (!rebind.el.isConnected || rebind.el.parentElement !== keys) {
      keysHtml = "";
      keys.replaceChildren(rebind.el);
    } else rebind.refresh();
    keys.classList.toggle("touch", touch);
    keys.classList.toggle("rebind", !touch);
    const prog = f.body.querySelector<HTMLElement>(".nst-set-prog");
    if (!prog) return;
    const ph = progressTiles(meta.data)
      .map(([k, v]) => `<div class="nst-set-ptile"><b>${esc(v)}</b><span>${esc(t(k))}</span></div>`)
      .join("");
    if (ph !== progHtml) {
      progHtml = ph;
      prog.innerHTML = ph;
    }
  }

  function motionDesc(m: CameraMotionSetting): string {
    if (m !== "auto") return t(`set.motion.${m}Desc`);
    const now = resolveCameraMotion("auto", reducedMotion());
    return `${t("set.motion.autoDesc")} ${t("set.motion.autoNow", { level: t(`set.motion.${now}`) })}`;
  }

  function qualityDesc(qs: QualitySetting): string {
    if (qs !== "auto") return t(`set.q.${qs}Desc`);
    const gfx = ctx.app.gfx;
    if (!gfx) return t("set.q.autoDesc");
    const res = gfx.scale < 1 ? ` ${t("set.q.autoRes", { pct: Math.round(gfx.scale * 100) })}` : "";
    return `${t("set.q.autoDesc")} ${t("set.q.autoNow", { tier: `${t(`set.q.${gfx.tier}`)}${res}` })}`;
  }

  function renderSub(): void {
    if (view === "export") {
      setText(qrCap, f.root.classList.contains("qr-off") ? t("set.qrTooLong") : code ? t("set.codeLen", { n: code.length }) : "");
    } else if (view === "import") {
      setText(qrCap, f.root.classList.contains("scanning") ? t("set.scanHint") : canScan() ? "" : t("set.noCam"));
    }
  }

  function setView(v: View): void {
    view = v;
    seq++;
    peekSeq++;
    window.clearTimeout(peekTimer);
    stopScan();
    f.root.classList.toggle("sub", v !== "main");
    q<HTMLElement>(".nst-set-main").inert = v !== "main";
    f.root.classList.remove("qr-off");
    f.root.dataset.view = v;
    subErr.textContent = "";
    subInfo.textContent = "";
    code = "";
    qrEl.textContent = "";
    text.value = "";
    text.readOnly = v === "export";
    setImportReady(false);
    if (v === "export") void fillExport(seq);
    relang();
    if (v === "import" && !coarsePointerOnly()) text.focus({ preventScroll: true });
  }

  async function fillExport(my: number): Promise<void> {
    const s = await meta.exportString();
    if (my !== seq) return;
    code = s;
    text.value = s;
    try {
      mountQr(qrEl, s);
    } catch {
      qrEl.textContent = "";
      f.root.classList.add("qr-off");
    }
    renderSub();
    if (!coarsePointerOnly()) {
      text.focus({ preventScroll: true });
      text.select();
    }
  }

  function stopScan(): void {
    if (scanner) {
      scanner.stop();
      scanner.video.remove();
      scanner = null;
    }
    f.root.classList.remove("scanning");
  }

  async function startScan(): Promise<void> {
    if (view !== "import" || f.root.classList.contains("scanning")) return;
    subErr.textContent = "";
    if (!canScan()) {
      subErr.textContent = t("set.noCam");
      return;
    }
    const my = seq;
    f.root.classList.add("scanning");
    renderSub();
    let s: QrScanner;
    try {
      s = await startQrScan(
        (found) => {
          if (my === seq) onScanned(found);
        },
        (found) => /NST[12]\./.test(found),
        960,
      );
    } catch {
      if (my !== seq) return;
      stopScan();
      subErr.textContent = t("set.camErr");
      renderSub();
      return;
    }
    if (my !== seq || !f.root.classList.contains("scanning")) {
      s.stop();
      return;
    }
    scanner = s;
    s.video.className = "nst-set-video";
    cam.prepend(s.video);
  }

  function onScanned(found: string): void {
    stopScan();
    text.value = found.trim();
    toast.show(t("set.scanned"));
    renderSub();
    void peek();
  }

  function setImportReady(on: boolean): void {
    const b = q<HTMLButtonElement>('[data-act="doImport"]');
    b.disabled = !on;
    b.classList.toggle("off", !on);
  }

  async function peek(): Promise<void> {
    const my = ++peekSeq;
    const raw = text.value.trim();
    subErr.textContent = "";
    subInfo.textContent = "";
    setImportReady(false);
    if (!raw || view !== "import") return;
    const d = healSave(await decodeSaveCode(raw));
    if (my !== peekSeq) return;
    if (!d) {
      subErr.textContent = t("set.importBad");
      return;
    }
    setImportReady(true);
    const stages = Object.values(d.stages).filter((r) => r.clears > 0).length;
    const gold = d.gold.toLocaleString(meta.data.settings.lang === "vi" ? "vi-VN" : "en-US");
    subInfo.textContent = t("set.preview", { stages, items: d.items.length, gold });
  }

  async function paste(): Promise<void> {
    try {
      const s = (await navigator.clipboard.readText()).trim();
      if (!s) throw new Error("empty");
      text.value = s;
      void peek();
    } catch {
      toast.show(t("set.pasteFail"), true);
    }
  }

  async function saveFile(): Promise<void> {
    const body = `${t("set.fileHeader")}\n${t("set.fileHow")}\n\n${code}\n`;
    try {
      if (await saveTextFile(saveFileName(), body)) {
        subErr.textContent = "";
        subInfo.textContent = t("set.fileSaved");
      }
    } catch {
      subInfo.textContent = "";
      subErr.textContent = t("set.fileFail");
    }
  }

  async function openFile(): Promise<void> {
    const my = seq;
    let s: string | null;
    try {
      s = await pickTextFile();
    } catch {
      if (my === seq) toast.show(t("set.fileReadFail"), true);
      return;
    }
    if (s === null || my !== seq) return;
    text.value = s.trim();
    await peek();
    if (my === seq && subErr.textContent) toast.show(t("set.fileReadFail"), true);
  }

  async function doImport(): Promise<void> {
    const raw = text.value.trim();
    if (!raw) {
      subErr.textContent = t("set.importEmpty");
      return;
    }
    if (busy) return;
    busy = true;
    const my = seq;
    const r = await meta.importString(raw);
    busy = false;
    if (r.ok) {
      toast.show(t("set.importOk"));
      if (my === seq) setView("main");
    } else {
      if (my === seq) subErr.textContent = t("set.importBad");
      toast.show(t("set.importBad"), true);
    }
  }

  function disarm(): void {
    window.clearTimeout(armTimer);
    resetArm = 0;
    quitArm = 0;
    renderArm();
  }

  function armLater(): void {
    window.clearTimeout(armTimer);
    armTimer = window.setTimeout(disarm, ARM_MS);
    renderArm();
  }

  function set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    if (meta.data.settings[key] !== value) meta.setSetting(key, value);
    sync();
  }

  async function copy(): Promise<void> {
    text.focus({ preventScroll: true });
    text.select();
    let ok = false;
    try {
      await navigator.clipboard.writeText(text.value);
      ok = true;
    } catch {
      ok = typeof document.execCommand === "function" && document.execCommand("copy");
    }
    subErr.textContent = ok ? "" : t("set.copyFail");
    subInfo.textContent = ok ? t("set.copied") : "";
  }

  f.body.addEventListener("input", (e) => {
    const input = e.target as HTMLInputElement;
    const key = input.dataset.k;
    if (key === "sfxVolume" || key === "musicVolume") set(key, Number(input.value) / 100);
    if (key === "brightness") set(key, Number(input.value) / 100);
  });
  f.body.addEventListener("change", (e) => {
    (e.target as HTMLElement).blur?.();
  });
  f.body.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const tabBtn = el.closest<HTMLElement>(".nst-set-tab");
    if (tabBtn) {
      const id = tabBtn.dataset.tabid as Tab;
      if (id !== tab) {
        disarm();
        setTab(id);
      }
      return;
    }
    const seg = el.closest<HTMLElement>("[data-seg] button");
    if (seg) {
      const kind = seg.parentElement!.dataset.seg;
      if (kind === "quality") set("quality", seg.dataset.val as QualitySetting);
      if (kind === "lang") set("lang", seg.dataset.val as Lang);
      if (kind === "fps") set("fpsCap", Number(seg.dataset.val) as FpsCap);
      if (kind === "motion") set("cameraMotion", seg.dataset.val as CameraMotionSetting);
      if (kind === "warn") set("warnColor", seg.dataset.val as WarnColor);
      return;
    }
    const toggle = SWITCHES.find(({ key }) => el.closest(`[data-k="${key}"]`));
    if (toggle) {
      set(toggle.key, !meta.data.settings[toggle.key]);
      return;
    }
    const act = el.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (!act && scanner && el.closest(".nst-set-cam")) {
      stopScan();
      renderSub();
      return;
    }
    switch (act) {
      case "export":
        setView("export");
        break;
      case "import":
        setView("import");
        break;
      case "back":
        setView("main");
        break;
      case "tutorial":
        if (opts.inRun) {
          toast.show(t("set.tutorialToastRun"));
          break;
        }
        deps.requestClose();
        ctx.actions.startRun(TUTORIAL_STAGE.id);
        break;
      case "copy":
        if (code) void copy();
        break;
      case "paste":
        void paste();
        break;
      case "saveFile":
        if (code) void saveFile();
        break;
      case "openFile":
        void openFile();
        break;
      case "scan":
        void startScan();
        break;
      case "doImport":
        void doImport();
        break;
      case "resume":
        deps.requestClose();
        break;
      case "quit":
        disarm();
        if (!quitPop?.isOpen()) {
          panel.inert = true;
          quitPop = confirmQuit(f.root, () => {
            panel.inert = false;
            f.body.querySelector<HTMLElement>('[data-act="quit"]')?.focus({ preventScroll: true });
          });
        }
        break;
      case "reset":
        if (resetArm < 2) {
          resetArm++;
          armLater();
        } else {
          disarm();
          meta.resetAll();
          toast.show(t("set.resetDone"));
        }
        break;
      case "leave":
        disarm();
        setConfirm(true);
        break;
    }
  });
  text.addEventListener("input", () => {
    setImportReady(false);
    window.clearTimeout(peekTimer);
    peekTimer = window.setTimeout(() => void peek(), 250);
  });
  text.addEventListener("keydown", (e) => {
    if (e.code !== "Escape") e.stopPropagation();
  });

  const offs = [
    meta.onChange(() => {
      if (f.isOpen()) {
        sync();
        side?.refresh();
      }
    }),
    onLangChange(() => {
      if (f.isOpen()) {
        relang();
        side?.refresh();
      }
    }),
  ];

  return {
    open(): void {
      disarm();
      if (opts.inRun) f.root.classList.toggle("no-leave", ctx.sim.run.state.phase === "idle");
      setView("main");
      setTab(tab);
      f.setOpen(true);
      side?.refresh();
    },
    handleEscape(): boolean {
      if (rebind.isCapturing()) {
        rebind.cancel();
        return true;
      }
      if (quitPop?.isOpen()) {
        quitPop.close();
        return true;
      }
      if (!confirm.classList.contains("on")) return false;
      setConfirm(false);
      return true;
    },
    close(): void {
      rebind.cancel();
      quitPop?.close();
      setConfirm(false);
      disarm();
      seq++;
      stopScan();
      window.clearTimeout(peekTimer);
      text.value = "";
      f.setOpen(false);
    },
    isOpen: () => f.isOpen(),
    dispose(): void {
      for (const off of offs) off();
      rebind.dispose();
      layoutEd.dispose();
      side?.dispose();
      seq++;
      stopScan();
      window.clearTimeout(peekTimer);
      window.clearTimeout(armTimer);
      f.root.remove();
    },
  };
}

