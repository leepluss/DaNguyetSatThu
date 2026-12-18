import { registerStrings, t } from "../ui/i18n";

registerStrings("vi", { "pwa.updating": "Đang cập nhật bản mới", "pwa.reload": "Tải lại ngay" });
registerStrings("en", { "pwa.updating": "Updating to the new version", "pwa.reload": "Reload now" });

const CHECK_EVERY_MS = 5 * 60 * 1000;
const MIN_GAP_MS = 30 * 1000;

export interface AutoUpdateOptions {
  canApply(): boolean;
  onStateChange(fn: () => void): () => void;
}

function swDisabled(): boolean {
  return new URLSearchParams(location.search).get("nosw") === "1";
}

export function initAutoUpdate(opts: AutoUpdateOptions): void {
  if (!("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  if (swDisabled()) {
    void sw.getRegistrations().then((list) => list.forEach((r) => void r.unregister()));
    return;
  }
  if (!import.meta.env.PROD) return;

  let reg: ServiceWorkerRegistration | null = null;
  let applying = false;
  let lastCheck = 0;

  const waitingWorker = (): ServiceWorker | null => {
    if (!reg || !sw.controller) return null;
    return reg.waiting;
  };

  const tryApply = (): void => {
    const next = waitingWorker();
    if (!next || applying || !opts.canApply()) return;
    applying = true;
    showUpdatingNote();
    next.postMessage({ type: "skipWaiting" });
    window.setTimeout(() => location.reload(), 4000);
  };

  sw.addEventListener("controllerchange", () => {
    if (applying) location.reload();
  });

  const watch = (r: ServiceWorkerRegistration): void => {
    r.addEventListener("updatefound", () => {
      const installing = r.installing;
      if (!installing) return;
      installing.addEventListener("statechange", () => {
        if (installing.state === "installed") tryApply();
      });
    });
  };

  const check = (force = false): void => {
    const now = Date.now();
    if (!reg || (!force && now - lastCheck < MIN_GAP_MS)) return;
    lastCheck = now;
    reg.update().catch(() => undefined);
    tryApply();
  };

  const start = (): void => {
    sw.register("./sw.js", { scope: "./", updateViaCache: "none" })
      .then((r) => {
        reg = r;
        watch(r);
        tryApply();
        check(true);
      })
      .catch((err: unknown) => {
        console.warn("[pwa] không đăng ký được service worker", err);
      });
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
  window.addEventListener("focus", () => check());
  window.addEventListener("online", () => check(true));
  window.setInterval(() => check(true), CHECK_EVERY_MS);
  opts.onStateChange(tryApply);
}

function showUpdatingNote(): void {
  const el = document.createElement("div");
  el.className = "nst-update-note";
  el.setAttribute("role", "status");
  const text = document.createElement("span");
  text.textContent = t("pwa.updating");
  const bar = document.createElement("span");
  bar.className = "nst-update-note__bar";
  bar.appendChild(document.createElement("i"));
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nst-update-note__btn";
  btn.textContent = t("pwa.reload");
  btn.addEventListener("click", () => location.reload());
  el.append(text, bar, btn);
  document.body.appendChild(el);
  window.setTimeout(() => btn.classList.add("on"), 2500);
}
