import "./lobby.css";
import { mountQr } from "../../net/qr";
import type { GuestAnswer, HostInvite } from "../../net/types";
import { MAX_PLAYERS } from "../../net/types";
import { GUEST_OPEN_TIMEOUT_MS } from "../../net/signal";
import { createScreenFrame, setText } from "../camp/screenFrame";
import type { Toast } from "../camp/toast";
import type { CampScreen, CampScreenDeps } from "../camp/types";
import { onLangChange, t } from "../i18n";
import { memberHtml, viewHtml } from "./lobbyViews";
import type { LobbyView } from "./lobbyViews";
import { canScan, createScanBox } from "./scan";
import { COOP_ICONS, coopErrorText, copyText, esc, isCancelled, looksLikeCode, playerColor } from "./util";

const ARM_MS = 3500;

export function createCoopScreen(deps: CampScreenDeps, toast: Toast, openStages?: () => void): CampScreen {
  const { ctx } = deps;
  const coop = (): typeof ctx.coop => ctx.coop;
  const f = createScreenFrame(deps.host, "nst-coop", () => deps.requestClose());
  const view$ = document.createElement("div");
  view$.className = "nst-coop-view";
  f.body.appendChild(view$);

  let view: LobbyView = "home";
  let gen = 0;
  let invite: HostInvite | null = null;
  let answer: GuestAnswer | null = null;
  let busy = false;
  let leaveArm = false;
  let kickArm = -1;
  let armTimer = 0;
  let errText = "";
  let answerAt = 0;
  let tick = 0;
  const htmlCache = new Map<Element, string>();

  const scan = createScanBox((on) => {
    view$.classList.toggle("scanning", on);
    renderControls();
  });

  const q = <T extends HTMLElement>(role: string): T | null => view$.querySelector<T>(`[data-role="${role}"]`);
  const setHtml = (el: Element, html: string): void => {
    if (htmlCache.get(el) === html) return;
    htmlCache.set(el, html);
    el.innerHTML = html;
  };

  function setView(v: LobbyView): void {
    scan.stop();
    view = v;
    gen++;
    busy = false;
    errText = "";
    window.clearInterval(tick);
    disarm(false);
    htmlCache.clear();
    view$.innerHTML = viewHtml(v);
    view$.dataset.view = v;
    f.root.dataset.view = v;
    const name = q<HTMLInputElement>("name");
    if (name) name.value = coop().name;
    relang();
  }

  function dropPending(): void {
    invite?.cancel();
    invite = null;
    answer?.cancel();
    answer = null;
  }

  const restingView = (): LobbyView => (coop().state.status === "idle" ? "home" : "room");

  function back(): void {
    if (view === "answer") {
      dropPending();
      setView("join");
      return;
    }
    dropPending();
    setView(view === "host" ? restingView() : "home");
  }

  function startInvite(): void {
    dropPending();
    setView("host");
    const my = gen;
    busy = true;
    renderControls();
    coop()
      .createInvite()
      .then((inv) => {
        if (my !== gen) {
          inv.cancel();
          return;
        }
        invite = inv;
        busy = false;
        const qr = q("qr");
        if (qr) mountQr(qr, inv.code);
        const code = q<HTMLTextAreaElement>("code");
        if (code) code.value = inv.code;
        renderAll();
      })
      .catch((err: unknown) => {
        if (my !== gen) return;
        busy = false;
        q("qr")?.classList.add("fail", "expired");
        showError(err);
      });
  }

  function syncLeft(): void {
    const el = q("left");
    if (!el) return;
    const s = Math.max(0, Math.ceil((answerAt + GUEST_OPEN_TIMEOUT_MS - Date.now()) / 1000));
    setText(el, t("coop.codeLeft", { n: s }));
    el.classList.toggle("low", s <= 15);
    if (s <= 0) window.clearInterval(tick);
  }

  function acceptAnswer(raw: string): void {
    const inv = invite;
    if (!inv || busy) return;
    const code = raw.trim();
    if (!looksLikeCode(code)) {
      showError(new Error("coop.err.badCode"));
      return;
    }
    const my = gen;
    busy = true;
    errText = "";
    renderControls();
    inv.accept(code).then(
      () => {
        if (invite === inv) invite = null;
        if (my !== gen) return;
        setView("room");
      },
      (err: unknown) => {
        if (my !== gen) return;
        busy = false;
        showError(err);
      },
    );
  }

  function submitInvite(raw: string): void {
    if (busy) return;
    const code = raw.trim();
    if (!looksLikeCode(code)) {
      showError(new Error("coop.err.badCode"));
      return;
    }
    const my = gen;
    busy = true;
    errText = "";
    renderControls();
    coop()
      .join(code)
      .then((ans) => {
        if (my !== gen) {
          ans.cancel();
          return;
        }
        answer = ans;
        setView("answer");
        const mine = gen;
        const qr = q("qr");
        if (qr) mountQr(qr, ans.code);
        const box = q<HTMLTextAreaElement>("code");
        if (box) box.value = ans.code;
        answerAt = Date.now();
        syncLeft();
        tick = window.setInterval(syncLeft, 1000);
        ans.link.then(
          () => {
            if (answer === ans) answer = null;
            if (mine !== gen) return;
            setView("room");
          },
          (err: unknown) => {
            if (answer === ans) answer = null;
            if (mine !== gen) return;
            window.clearInterval(tick);
            q("wait")?.classList.add("off");
            q("qr")?.classList.add("expired");
            showError(err);
          },
        );
      })
      .catch((err: unknown) => {
        if (my !== gen) return;
        busy = false;
        showError(err);
      });
  }

  async function toggleScan(): Promise<void> {
    if (scan.active) {
      scan.stop();
      return;
    }
    const cam = q("cam");
    if (!cam) return;
    errText = "";
    renderControls();
    const forView = view;
    try {
      await scan.start(cam, (code) => {
        if (view !== forView) return;
        const input = q<HTMLTextAreaElement>("input");
        if (input) input.value = code;
        if (view === "host") acceptAnswer(code);
        else if (view === "join") submitInvite(code);
      });
    } catch (err) {
      if (view === forView) showError(err);
    }
  }

  function showError(err: unknown): void {
    if (isCancelled(err)) return;
    errText = coopErrorText(err);
    renderControls();
    if (!q("err")) toast.show(errText, true);
  }

  function relang(): void {
    const st = coop().state;
    const head: Record<LobbyView, [string, string]> = {
      home: ["coop.title", t("coop.homeSub", { n: MAX_PLAYERS })],
      host: ["coop.inviteTitle", t("coop.inviteSub", { n: Math.min(MAX_PLAYERS, Math.max(2, st.members.length + 1)), max: MAX_PLAYERS })],
      join: ["coop.joinTitle", t("coop.joinSub")],
      answer: ["coop.answerTitle", ""],
      room: ["coop.roomTitle", ""],
    };
    setText(f.kicker, t("coop.kicker"));
    setText(f.title, t(head[view][0]));
    setText(f.sub, head[view][1]);
    f.close.setAttribute("aria-label", t("coop.back"));
    view$.querySelectorAll<HTMLElement>("[data-t]").forEach((el) => setText(el, t(el.dataset.t!)));
    view$.querySelectorAll<HTMLInputElement>("[data-ph]").forEach((el) => (el.placeholder = t(el.dataset.ph!)));
    renderAll();
  }

  function renderAll(): void {
    if (view === "room") renderRoom();
    else setHtml(f.headExtra, "");
    renderControls();
  }

  function renderControls(): void {
    const err = q("err");
    if (err) setText(err, errText);
    const scanBtn = view$.querySelector<HTMLButtonElement>('[data-act="scan"]');
    if (scanBtn) {
      const can = canScan();
      scanBtn.disabled = !can || busy;
      scanBtn.classList.toggle("off", !can || busy);
      scanBtn.title = can ? "" : t("coop.noCamera");
      const label = q("scanLabel");
      if (label) setText(label, t(scan.active ? "coop.scanStop" : "coop.scan"));
    }
    const camHint = q("camHint");
    if (camHint) setText(camHint, t("coop.scanHint"));
    const go = q("goLabel");
    if (go) {
      const empty = (q<HTMLTextAreaElement>("input")?.value.trim() ?? "") === "";
      const waiting = busy || (view === "host" && !invite) || empty;
      setText(go, t(busy ? (view === "host" && !invite ? "coop.preparing" : "coop.connecting") : go.dataset.go!));
      const btn = go.closest("button")!;
      btn.disabled = waiting;
      btn.classList.toggle("off", waiting);
      btn.classList.toggle("busy", busy);
    }
    const paste = view$.querySelector<HTMLButtonElement>('[data-act="paste"]');
    if (paste) {
      paste.hidden = typeof navigator === "undefined" || !navigator.clipboard || typeof navigator.clipboard.readText !== "function";
      paste.disabled = busy;
      paste.classList.toggle("off", busy);
    }
    view$.querySelectorAll<HTMLButtonElement>(".nst-coop-retry").forEach((b) => (b.hidden = errText === "" || busy));
    if (view === "home") {
      const noName = (q<HTMLInputElement>("name")?.value.trim() ?? "") === "";
      view$.querySelectorAll<HTMLButtonElement>(".nst-coop-choice").forEach((b) => {
        b.disabled = noName;
        b.classList.toggle("off", noName);
      });
      const need = q("needName");
      if (need) setText(need, noName ? t("coop.needName") : "");
    }
    view$.querySelector('[data-act="copy"]')?.classList.toggle("off", view === "host" && !invite);
    if (view === "room") renderRoomButtons();
  }

  function renderRoom(): void {
    const st = coop().state;
    setHtml(f.headExtra, `<span class="nst-coop-count">${COOP_ICONS.coop}<b>${esc(t("coop.roomCount", { n: st.members.length, max: MAX_PLAYERS }))}</b></span>`);
    const isHost = st.role === "host";
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const slot = view$.querySelector<HTMLElement>(`[data-slot="${i}"]`);
      if (!slot) continue;
      const m = st.members[i];
      slot.classList.toggle("empty", !m);
      slot.classList.toggle("local", !!m?.local);
      if (!m) {
        setHtml(slot, `<span class="nst-coop-seal">${COOP_ICONS.plus}</span><span class="nst-coop-mname">${esc(t("coop.empty"))}</span>`);
        slot.style.removeProperty("--pc");
        continue;
      }
      slot.style.setProperty("--pc", playerColor(m.playerId));
      setHtml(slot, memberHtml(m, isHost, kickArm));
      const ping = slot.querySelector<HTMLElement>(".nst-coop-ping");
      const pingText = ping?.querySelector<HTMLElement>("span");
      if (ping && pingText) {
        setText(pingText, m.local ? "" : m.pingMs < 0 ? t("coop.pingNone") : t("coop.ping", { n: Math.round(m.pingMs) }));
        ping.hidden = m.local;
        ping.classList.toggle("slow", m.pingMs > 120);
        ping.classList.toggle("wait", m.pingMs < 0);
      }
    }
    const hint = q("hint");
    if (hint) {
      const key = st.status === "starting" ? "coop.statusStarting" : st.status === "inRun" ? "coop.statusInRun" : isHost ? "coop.hintHost" : "coop.hintClient";
      setText(hint, t(key));
    }
  }

  function renderRoomButtons(): void {
    const st = coop().state;
    const isHost = st.role === "host";
    const more = view$.querySelector<HTMLButtonElement>('[data-act="more"]');
    if (more) {
      const full = st.members.length >= MAX_PLAYERS;
      more.hidden = !isHost;
      const off = full || st.status !== "lobby";
      more.disabled = off;
      more.classList.toggle("off", off);
      const label = q("moreLabel");
      if (label) setText(label, t(full ? "coop.full" : "coop.inviteMore"));
    }
    const sortie = view$.querySelector<HTMLButtonElement>('[data-act="sortie"]');
    if (sortie) {
      sortie.hidden = !isHost || !openStages;
      const off = st.status !== "lobby";
      sortie.disabled = off;
      sortie.classList.toggle("off", off);
    }
    const leave = view$.querySelector<HTMLButtonElement>('[data-act="leave"]');
    if (leave) {
      leave.classList.toggle("armed", leaveArm);
      const label = q("leaveLabel");
      if (label) setText(label, t(isHost ? (leaveArm ? "coop.disbandArm" : "coop.disband") : leaveArm ? "coop.leaveArm" : "coop.leave"));
    }
  }

  function disarm(redraw = true): void {
    window.clearTimeout(armTimer);
    leaveArm = false;
    kickArm = -1;
    if (redraw && view === "room") renderAll();
  }

  function armLater(): void {
    window.clearTimeout(armTimer);
    armTimer = window.setTimeout(() => disarm(), ARM_MS);
    renderAll();
  }

  view$.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const kickBtn = el.closest<HTMLElement>("[data-kick]");
    if (kickBtn) {
      const id = Number(kickBtn.dataset.kick);
      if (kickArm !== id) {
        leaveArm = false;
        kickArm = id;
        armLater();
      } else {
        disarm();
        coop().kick(id);
      }
      return;
    }
    const btn = el.closest<HTMLButtonElement>("[data-act]");
    if (!btn || btn.disabled) return;
    const input = q<HTMLTextAreaElement>("input");
    switch (btn.dataset.act) {
      case "create":
        startInvite();
        break;
      case "join":
        dropPending();
        setView("join");
        break;
      case "more":
      case "retry":
        startInvite();
        break;
      case "retryJoin":
        dropPending();
        setView("join");
        break;
      case "sortie":
        openStages?.();
        break;
      case "paste": {
        const target = input;
        if (!target || !navigator.clipboard?.readText) return;
        void navigator.clipboard.readText().then(
          (txt) => {
            if (!target.isConnected) return;
            target.value = txt.trim();
            errText = "";
            renderControls();
            target.focus();
          },
          () => toast.show(t("coop.pasteFail"), true),
        );
        break;
      }
      case "back":
        back();
        break;
      case "scan":
        void toggleScan();
        break;
      case "accept":
        acceptAnswer(input?.value ?? "");
        break;
      case "joinGo":
        submitInvite(input?.value ?? "");
        break;
      case "copy": {
        const box = q<HTMLTextAreaElement>("code");
        if (!box?.value) return;
        void copyText(box.value, box).then((ok) => toast.show(t(ok ? "coop.copied" : "coop.copyFail"), !ok));
        break;
      }
      case "leave":
        if (!leaveArm) {
          kickArm = -1;
          leaveArm = true;
          armLater();
        } else {
          disarm(false);
          dropPending();
          coop().leave();
          setView("home");
        }
        break;
    }
    btn.blur();
  });
  view$.addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.role === "name") {
      coop().setName(el.value.trim());
      renderControls();
    } else if (el.dataset.role === "input") {
      errText = "";
      renderControls();
    }
  });
  view$.addEventListener("keydown", (e) => {
    const el = e.target as HTMLElement;
    if (!el.matches("input, textarea") || e.code === "Escape") return;
    e.stopPropagation();
    if ((e.code === "Enter" || e.code === "NumpadEnter") && el.dataset.role !== "code") {
      e.preventDefault();
      if (el.dataset.role === "name") (el as HTMLInputElement).blur();
      else if (view === "host") acceptAnswer((el as HTMLTextAreaElement).value);
      else if (view === "join") submitInvite((el as HTMLTextAreaElement).value);
    }
  });
  view$.addEventListener("focusin", (e) => {
    const el = e.target as HTMLTextAreaElement;
    if (el.dataset.role === "code") el.select();
  });

  function onCoopChange(): void {
    if (!f.isOpen()) return;
    const st = coop().state;
    if (view === "room" && st.status === "idle") {
      setView("home");
      return;
    }
    if (view === "home" && st.status !== "idle") {
      setView("room");
      return;
    }
    if (view === "host") relang();
    else renderAll();
  }

  let offCoop = coop().onChange(onCoopChange);
  let boundCoop = coop();
  const offLang = onLangChange(() => {
    if (f.isOpen()) relang();
  });

  return {
    open(): void {
      if (boundCoop !== coop()) {
        offCoop();
        boundCoop = coop();
        offCoop = coop().onChange(onCoopChange);
      }
      setView(restingView());
      f.setOpen(true);
    },
    close(): void {
      scan.stop();
      window.clearInterval(tick);
      dropPending();
      gen++;
      disarm(false);
      f.setOpen(false);
      view$.innerHTML = "";
      htmlCache.clear();
    },
    isOpen: () => f.isOpen(),
    dispose(): void {
      scan.stop();
      dropPending();
      offCoop();
      offLang();
      window.clearTimeout(armTimer);
      window.clearInterval(tick);
      f.root.remove();
    },
  };
}
