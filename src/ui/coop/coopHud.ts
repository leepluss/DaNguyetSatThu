import "./coop.css";
import { COOP } from "../../data/coop";
import type { PresentationContext } from "../../game/context";
import { secondsToTicks } from "../../sim/core/constants";
import type { PlayerEntity } from "../../sim/core/entity";
import { boxSize } from "../../render/boxSize";
import { setText } from "../camp/screenFrame";
import { t } from "../i18n";
import type { CoopNotices } from "./notices";
import { memberName, playerColor } from "./util";

export interface CoopHud {
  update(dt: number): void;
  relang(): void;
  dispose(): void;
}

const TAG_Y = 2.3;
const RING_Y = 0.5;
const EDGE = 40;
const EDGE_TOP = 96;
const EDGE_BOTTOM = 0.45;

interface Mate {
  playerId: number;
  row: HTMLElement;
  name: HTMLElement;
  fill: HTMLElement;
  state: HTMLElement;
  tag: HTMLElement;
  ring: HTMLElement;
  ringName: HTMLElement;
  ringHint: HTMLElement;
  key: string;
  tagKey: string;
  ringKey: string;
}

export function createCoopHud(ctx: PresentationContext, hud: HTMLElement, safe: HTMLElement, notices: CoopNotices): CoopHud {
  const layer = document.createElement("div");
  layer.className = "nst-coop-layer";
  hud.appendChild(layer);
  const panel = document.createElement("div");
  panel.className = "nst-coop-team";
  safe.appendChild(panel);
  const down = document.createElement("div");
  down.className = "nst-coop-down";
  down.innerHTML = `<div class="nst-coop-down-title"></div><div class="nst-coop-down-sub"></div><div class="nst-coop-down-bar"><i></i></div><div class="nst-coop-down-left"></div>`;
  hud.appendChild(down);
  const downTitle = down.querySelector(".nst-coop-down-title") as HTMLElement;
  const downSub = down.querySelector(".nst-coop-down-sub") as HTMLElement;
  const downFill = down.querySelector(".nst-coop-down-bar i") as HTMLElement;
  const downLeft = down.querySelector(".nst-coop-down-left") as HTMLElement;

  const mates = new Map<number, Mate>();
  const pt = { x: 0, y: 0 };
  let shown = false;
  let downShown = false;
  let downKey = -1;
  let note: HTMLElement | null = null;

  const fullTicks = (): number => Math.max(1, secondsToTicks(COOP.reviveSec));
  const active = (): boolean => ctx.app.mode === "run" && ctx.coop.state.members.length > 1;
  const nameOf = (playerId: number): string => {
    if (playerId === ctx.localPlayer) return t("coop.you");
    return memberName(ctx.coop.state.members.find((m) => m.playerId === playerId), playerId);
  };
  const playerOfEntity = (id: number): PlayerEntity | undefined => {
    const e = ctx.sim.getEntity(id);
    return e && e.kind === "player" ? e : undefined;
  };

  function mate(playerId: number): Mate {
    let m = mates.get(playerId);
    if (m) return m;
    const color = playerColor(playerId);
    const row = document.createElement("div");
    row.className = "nst-coop-mate";
    row.style.setProperty("--pc", color);
    row.innerHTML = `<i class="nst-coop-mate-seal"></i><span class="nst-coop-mate-body"><span class="nst-coop-mate-name"></span><span class="nst-coop-mate-bar"><i></i></span></span><em class="nst-coop-mate-state"></em>`;
    panel.appendChild(row);
    const tag = document.createElement("div");
    tag.className = "nst-coop-nametag";
    tag.style.setProperty("--pc", color);
    const ring = document.createElement("div");
    ring.className = "nst-coop-ring";
    ring.style.setProperty("--pc", color);
    ring.innerHTML = `<span class="nst-coop-ring-name"></span><i class="nst-coop-ring-disc"><i></i></i><span class="nst-coop-ring-hint"></span>`;
    layer.append(tag, ring);
    m = {
      playerId,
      row,
      name: row.querySelector(".nst-coop-mate-name") as HTMLElement,
      fill: row.querySelector(".nst-coop-mate-bar i") as HTMLElement,
      state: row.querySelector(".nst-coop-mate-state") as HTMLElement,
      tag,
      ring,
      ringName: ring.querySelector(".nst-coop-ring-name") as HTMLElement,
      ringHint: ring.querySelector(".nst-coop-ring-hint") as HTMLElement,
      key: "",
      tagKey: "",
      ringKey: "",
    };
    mates.set(playerId, m);
    return m;
  }

  function dropMate(m: Mate): void {
    m.row.remove();
    m.tag.remove();
    m.ring.remove();
    mates.delete(m.playerId);
  }

  function project(x: number, y: number, z: number, clamp: boolean): "in" | "out" | "none" {
    const { w, h } = boxSize(ctx.canvas);
    if (w === 0 || h === 0) return "none";
    const front = ctx.view.worldToScreen(x, y, z, pt);
    if (front && pt.x >= 0 && pt.x <= w && pt.y >= 0 && pt.y <= h) return "in";
    if (!clamp) return "none";
    const top = EDGE_TOP;
    const bottom = Math.max(top + 40, h * EDGE_BOTTOM);
    const sx = front ? pt.x : w - pt.x;
    const sy = front ? pt.y : h - pt.y;
    pt.x = Math.max(EDGE, Math.min(w - EDGE, sx));
    pt.y = Math.max(top, Math.min(bottom, sy));
    return "out";
  }

  function updateMate(m: Mate, p: PlayerEntity | undefined, me: PlayerEntity | undefined): void {
    const dead = !!p && p.action === "dead";
    const hpFrac = p ? Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp))) : 0;
    const revFrac = dead && p ? Math.max(0, Math.min(1, p.reviveTicks / fullTicks())) : 0;
    const name = nameOf(m.playerId);
    const key = `${name}|${dead ? 1 : 0}|${Math.round((dead ? revFrac : hpFrac) * 100)}|${p ? 1 : 0}`;
    if (key !== m.key) {
      m.key = key;
      setText(m.name, name);
      m.row.classList.toggle("down", dead);
      m.row.classList.toggle("gone", !p);
      m.row.classList.toggle("low", !dead && hpFrac < 0.3);
      m.fill.style.transform = `scaleX(${dead ? revFrac : hpFrac})`;
      setText(m.state, dead ? t("coop.downTag") : "");
    }
    let tagKey = "";
    let ringKey = "";
    if (p) {
      const pos = ctx.view.getDisplayPosition(p.id) ?? p;
      if (!dead) {
        const where = project(pos.x, TAG_Y, pos.z, true);
        if (where === "in") tagKey = `${Math.round(pt.x)},${Math.round(pt.y)},in,0`;
        else if (where === "out") {
          const { w, h } = boxSize(ctx.canvas);
          const ang = Math.atan2(pt.y - h / 2, pt.x - w / 2);
          tagKey = `${Math.round(pt.x)},${Math.round(pt.y)},out,${Math.round((ang * 180) / Math.PI)}`;
        }
      }
      if (dead) {
        const where = project(pos.x, RING_Y, pos.z, true);
        if (where !== "none") {
          let hint = "";
          if (where === "in" && me && me.action !== "dead") {
            const dx = me.x - p.x;
            const dz = me.z - p.z;
            hint = dx * dx + dz * dz <= COOP.reviveRadius * COOP.reviveRadius ? t("coop.reviving") : t("coop.reviveHint");
          }
          ringKey = `${Math.round(pt.x)},${Math.round(pt.y)},${where},${Math.round(revFrac * 100)},${hint},${name}`;
          if (ringKey !== m.ringKey) {
            m.ring.style.transform = `translate(${Math.round(pt.x)}px, ${Math.round(pt.y)}px)`;
            m.ring.style.setProperty("--p", revFrac.toFixed(3));
            m.ring.classList.toggle("edge", where === "out");
            m.ring.classList.toggle("near", hint === t("coop.reviving"));
            setText(m.ringName, name);
            setText(m.ringHint, hint);
          }
        }
      }
    }
    if (tagKey !== m.tagKey) {
      if (tagKey) {
        const [x, y, where, ang] = tagKey.split(",");
        m.tag.style.transform = `translate(${x}px, ${y}px)`;
        m.tag.classList.toggle("edge", where === "out");
        m.tag.style.setProperty("--ang", `${ang ?? 0}deg`);
        setText(m.tag, name);
      }
      m.tag.classList.toggle("on", !!tagKey);
      m.tagKey = tagKey;
    } else if (tagKey && m.tag.textContent !== name) setText(m.tag, name);
    if (ringKey !== m.ringKey) {
      m.ring.classList.toggle("on", !!ringKey);
      m.ringKey = ringKey;
    }
  }

  function updateDown(me: PlayerEntity | undefined): void {
    const phase = ctx.sim.run.state.phase;
    const on = !!me && me.action === "dead" && phase !== "victory" && phase !== "defeat";
    if (on !== downShown) {
      downShown = on;
      down.classList.toggle("on", on);
      document.documentElement.classList.toggle("nst-coop-downed", on);
      if (on) relangDown();
    }
    if (!on || !me) return;
    const frac = Math.max(0, Math.min(1, me.reviveTicks / fullTicks()));
    const k = Math.round(frac * 200);
    if (k === downKey) return;
    downKey = k;
    downFill.style.transform = `scaleX(${frac.toFixed(3)})`;
    down.classList.toggle("reviving", frac > 0);
    syncDownLeft(frac);
  }

  function syncDownLeft(frac: number): void {
    if (frac > 0) {
      const s = Math.max(0, (1 - frac) * COOP.reviveSec);
      const txt = s.toFixed(1);
      setText(downLeft, t("coop.reviveLeft", { s: t("num.decimal") === "," ? txt.replace(".", ",") : txt }));
    } else setText(downLeft, t("coop.downAuto"));
  }

  function relangDown(): void {
    setText(downTitle, t("coop.downTitle"));
    setText(downSub, t("coop.downSub"));
    downKey = -1;
  }

  function syncSettingsNote(on: boolean): void {
    if (!note) {
      const head = ctx.uiRoot.querySelector<HTMLElement>(".nst-run-set .nst-set .nst-camp-head-text");
      if (!head) return;
      note = document.createElement("div");
      note.className = "nst-coop-setnote";
      head.appendChild(note);
    }
    note.classList.toggle("on", on);
    if (on) setText(note, t("coop.runNote"));
  }

  const offs = [
    ctx.bus.on("revive", (e) => {
      if (!active()) return;
      const name = nameOf(e.playerId);
      const by = e.byId ? playerOfEntity(e.byId) : undefined;
      notices.show(by ? t("coop.revived", { by: nameOf(by.playerId), name }) : t("coop.selfRevived", { name }));
    }),
    ctx.bus.on("death", (e) => {
      if (!active()) return;
      const p = playerOfEntity(e.id);
      if (!p || p.playerId === ctx.localPlayer) return;
      const phase = ctx.sim.run.state.phase;
      if (phase !== "defeat") notices.show(t("coop.downed", { name: nameOf(p.playerId) }), true);
    }),
  ];

  return {
    update(): void {
      const on = active();
      if (on !== shown) {
        shown = on;
        layer.classList.toggle("on", on);
        panel.classList.toggle("on", on);
        if (!on) {
          for (const m of Array.from(mates.values())) dropMate(m);
          down.classList.remove("on");
          downShown = false;
          document.documentElement.classList.remove("nst-coop-downed");
        }
      }
      syncSettingsNote(ctx.coop.state.status === "inRun" || on);
      if (!on) return;
      const st = ctx.coop.state;
      const local = ctx.localPlayer;
      const me = ctx.sim.getPlayerEntity(local);
      const seen = new Set<number>();
      for (const mem of st.members) {
        if (mem.playerId === local) continue;
        seen.add(mem.playerId);
        updateMate(mate(mem.playerId), ctx.sim.getPlayerEntity(mem.playerId), me);
      }
      for (const m of Array.from(mates.values())) if (!seen.has(m.playerId)) dropMate(m);
      updateDown(me);
    },
    relang(): void {
      for (const m of mates.values()) {
        m.key = "";
        m.ringKey = "";
        m.tagKey = "";
      }
      if (downShown) relangDown();
      if (note?.classList.contains("on")) setText(note, t("coop.runNote"));
    },
    dispose(): void {
      for (const off of offs) off();
      layer.remove();
      panel.remove();
      down.remove();
      note?.remove();
      document.documentElement.classList.remove("nst-coop-downed");
    },
  };
}
