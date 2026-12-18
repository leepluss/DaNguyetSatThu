import "./pauseObjective.css";
import { CODEX_ENEMY } from "../data/codex";
import { REWARDS } from "../data/rewards";
import { stageById } from "../data/stages";
import type { StarCondition } from "../data/stages";
import type { PresentationContext } from "../game/context";
import { SIM_HZ } from "../sim/core/constants";
import { onLangChange, registerStrings, t } from "./i18n";
import { GLYPH, ROOM_MARKS } from "./icons";
import { escapeHtml, formatSeconds, formatTicks, groupNumber, rewardIconHtml, rewardName, stageName, starText, traitDesc, traitName } from "./runText";
import { enemyLabel, stageBossArchetype } from "./storyText";
import "./depthStrings";

registerStrings("vi", {
  "pobj.kicker": "Mục tiêu",
  "pobj.clear": "Quét sạch quái trong phòng",
  "pobj.elite": "Hạ gục {name}",
  "pobj.eliteAny": "Hạ gục quái tinh anh",
  "pobj.boss": "Đánh bại {name}",
  "pobj.reward": "Chọn một ân thưởng",
  "pobj.door": "Bước vào cửa đã mở để sang phòng kế",
  "pobj.done": "Hoàn thành ải",
  "pobj.room": "Phòng {n}/{total}",
  "pobj.stars": "Điều kiện sao",
  "pobj.stats": "Thống kê trận",
  "pobj.time": "Thời gian",
  "pobj.kills": "Quái hạ",
  "pobj.combo": "Combo",
  "pobj.rooms": "Phòng qua",
  "pobj.boons": "Ân thưởng đã có",
  "pobj.noBoons": "Chưa có ân thưởng nào",
  "pobj.traits": "Đặc tính ải",
});

registerStrings("en", {
  "pobj.kicker": "Objective",
  "pobj.clear": "Clear every enemy in the room",
  "pobj.elite": "Defeat {name}",
  "pobj.eliteAny": "Defeat the elite",
  "pobj.boss": "Defeat {name}",
  "pobj.reward": "Choose a boon",
  "pobj.door": "Step through the open door",
  "pobj.done": "Stage complete",
  "pobj.room": "Room {n}/{total}",
  "pobj.stars": "Star goals",
  "pobj.stats": "Run stats",
  "pobj.time": "Time",
  "pobj.kills": "Kills",
  "pobj.combo": "Combo",
  "pobj.rooms": "Rooms",
  "pobj.boons": "Boons owned",
  "pobj.noBoons": "No boons yet",
  "pobj.traits": "Stage traits",
});

export interface PauseObjective {
  refresh(): void;
  dispose(): void;
}

const svg = (inner: string): string => `<svg viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;

export function createPauseObjective(parent: HTMLElement, ctx: PresentationContext): PauseObjective {
  const el = document.createElement("aside");
  el.className = "nst-pobj";
  parent.appendChild(el);

  const objective = (): string => {
    const s = ctx.sim.run.state;
    const stage = stageById(s.stageId);
    if (s.phase === "reward") return t("pobj.reward");
    if (s.phase === "door") return t("pobj.door");
    if (s.phase === "victory") return t("pobj.done");
    if (s.roomKind === "boss") {
      const b = stageBossArchetype(s.stageId);
      return t("pobj.boss", { name: b ? enemyLabel(b) : t("run.banner.elite") });
    }
    if (s.roomKind === "elite") {
      const fixed = stage?.rooms[s.roomIndex]?.fixed ?? [];
      const e = fixed.find((f) => CODEX_ENEMY[f.archetype]?.rank === "elite")?.archetype ?? fixed[0]?.archetype;
      return e ? t("pobj.elite", { name: enemyLabel(e) }) : t("pobj.eliteAny");
    }
    return t("pobj.clear");
  };

  const starRow = (c: StarCondition): string => {
    const s = ctx.sim.run.state;
    let state: "ok" | "fail" | "wait" = "wait";
    let detail = "";
    if (c.kind === "time") {
      const sec = s.stats.ticks / SIM_HZ;
      state = sec > c.seconds ? "fail" : "ok";
      detail = `${formatTicks(s.stats.ticks)} / ${formatSeconds(c.seconds)}`;
    } else if (c.kind === "damageTaken") {
      const taken = Math.round(s.stats.damageTaken);
      state = taken > c.max ? "fail" : "ok";
      detail = `${groupNumber(taken)} / ${groupNumber(c.max)}`;
    } else if (s.phase === "victory") state = "ok";
    const mark = state === "fail" ? GLYPH.skull : state === "ok" ? GLYPH.check : GLYPH.hourglass;
    return `<li class="${state}"><i>${svg(mark)}</i><span>${escapeHtml(starText(c))}${detail ? `<small>${escapeHtml(detail)}</small>` : ""}</span></li>`;
  };

  function render(): void {
    const s = ctx.sim.run.state;
    const stage = stageById(s.stageId);
    if (!stage) {
      el.innerHTML = "";
      return;
    }
    const kind = s.roomKind;
    const rooms = stage.rooms
      .map((r, i) => {
        const cls = `${r.kind}${i < s.roomIndex ? " done" : i === s.roomIndex ? " cur" : ""}`;
        return `<i class="${cls}">${r.kind === "normal" ? "" : (ROOM_MARKS[r.kind] ?? "")}</i>`;
      })
      .join("");
    const depth = s.depth > 0 ? `<em>${escapeHtml(t("depth.hud", { n: s.depth }))}</em>` : "";
    const ps = s.players[ctx.localPlayer];
    const order = ps ? ps.order.filter((id, i, a) => a.indexOf(id) === i && (ps.rewards[id] ?? 0) > 0) : [];
    const boons = order.length
      ? `<div class="nst-pobj-boons">${order
          .map((id) => {
            const lv = ps?.rewards[id] ?? 0;
            const name = rewardName(REWARDS[id], id);
            return `<span class="nst-pobj-boon" title="${escapeHtml(name)}">${rewardIconHtml(id)}${REWARDS[id]?.instant ? "" : `<b>${lv}</b>`}</span>`;
          })
          .join("")}</div>`
      : `<p class="nst-pobj-empty">${escapeHtml(t("pobj.noBoons"))}</p>`;
    const stat = (k: string, v: string): string => `<div><b>${escapeHtml(v)}</b><span>${escapeHtml(t(k))}</span></div>`;
    const traits = stage.traits
      .map((id) => `<span class="nst-pobj-trait" title="${escapeHtml(traitDesc(id))}">${escapeHtml(traitName(id))}</span>`)
      .join("");
    el.innerHTML = `<div class="nst-pobj-head">
        <span class="nst-pobj-kicker">${escapeHtml(t("pobj.kicker"))}</span>
        <div class="nst-pobj-stage">${escapeHtml(stageName(s.stageId))}${depth}</div>
      </div>
      <div class="nst-pobj-goal ${kind}">
        <span class="nst-pobj-goalmark">${ROOM_MARKS[kind] ?? svg(GLYPH.swords)}</span>
        <div><b>${escapeHtml(objective())}</b><small>${escapeHtml(t("pobj.room", { n: s.roomIndex + 1, total: s.roomTotal || stage.rooms.length }))}</small></div>
      </div>
      <div class="nst-pobj-rooms" style="--n:${stage.rooms.length}">${rooms}</div>
      <section><h4>${svg(GLYPH.badge)}${escapeHtml(t("pobj.stars"))}</h4><ul class="nst-pobj-stars">${stage.stars.map(starRow).join("")}</ul></section>
      <section class="nst-pobj-statsec"><h4>${svg(GLYPH.swords)}${escapeHtml(t("pobj.stats"))}</h4><div class="nst-pobj-stats">${
        stat("pobj.time", formatTicks(s.stats.ticks)) +
        stat("pobj.kills", groupNumber(s.stats.kills)) +
        stat("pobj.combo", groupNumber(s.stats.maxCombo)) +
        stat("pobj.rooms", `${s.stats.roomsCleared}/${stage.rooms.length}`)
      }</div></section>
      <section><h4>${svg(GLYPH.gift)}${escapeHtml(t("pobj.boons"))}<small>${order.length}</small></h4>${boons}</section>
      ${traits ? `<section class="nst-pobj-traitsec"><h4>${svg(GLYPH.moon)}${escapeHtml(t("pobj.traits"))}</h4><div class="nst-pobj-traits">${traits}</div></section>` : ""}`;
  }

  const offLang = onLangChange(() => {
    if (el.isConnected && el.innerHTML) render();
  });

  return {
    refresh: render,
    dispose(): void {
      offLang();
      el.remove();
    },
  };
}

