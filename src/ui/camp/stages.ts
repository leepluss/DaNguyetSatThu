import "./stages.css";
import "../depthStrings";
import { playUi } from "../../audio/index";
import { CHAPTERS, chapterOfStage } from "../../data/chapters";
import { DEPTH_MAX, depthDropTierAdd, depthExtraItems, depthFirstClearCrystal, depthFirstClearShard, depthLootMul, depthScale, finalStageId } from "../../data/depth";
import type { ChapterDef, StarMilestone } from "../../data/chapters";
import { STAGES, TUTORIAL_STAGE } from "../../data/stages";
import { tutorialDone } from "../tutorial/store";
import "../tutorial/strings";
import type { MetaFail } from "../../meta/types";
import type { StoryViewer } from "../story/storyViewer";
import { onLangChange, t } from "../i18n";
import { CRESCENT_SVG, GLYPH, ROOM_MARKS, sealArt, sealHtml, traitGlyph } from "../icons";
import type { SealArt } from "../icons";
import { CODEX_ENEMY } from "../../data/codex";
import { DROP_TABLE, RARITIES } from "../../data/equipment";
import type { Rarity } from "../../data/equipment";
import { ENEMIES } from "../../data/enemies";
import type { EnemyStats } from "../../data/enemies";
import { attachTips } from "./tips";
import { codexImageUrl, enemyLabel, imageKnown, probeImage } from "../storyText";
import { JUICE_COLORS, burstAt, ringAt, slam } from "../juice";
import { chapterBlurb, chapterName, escapeHtml, formatTicks, groupNumber, rarityName, stageName, starText, traitDesc, traitName } from "../runText";
import { CAMP_ICONS } from "./campIcons";
import { createMilestonePopup } from "./milestoneReward";
import { createScreenFrame, setText } from "./screenFrame";
import type { Toast } from "./toast";
import type { CampScreen, CampScreenDeps } from "./types";

export function moonsHtml(stars: readonly boolean[] | undefined, count = 3): string {
  let html = "";
  for (let i = 0; i < count; i++) html += `<span class="${stars?.[i] ? "on" : ""}">${CRESCENT_SVG}</span>`;
  return `<span class="nst-camp-moons">${html}</span>`;
}

export function costHtml(kind: "gold" | "crystal" | "shard", n: number): string {
  return `<span class="nst-camp-cost ${kind}">${CAMP_ICONS[kind]}${groupNumber(n)}</span>`;
}

export function failText(reason: MetaFail): string {
  return t(`fail.${reason}`);
}

const STAGE_ORDER: string[] = CHAPTERS.flatMap((c) => c.stages);

export function prevStageOf(id: string): string {
  const i = STAGE_ORDER.indexOf(id);
  return i > 0 ? (STAGE_ORDER[i - 1] ?? "") : "";
}

export function createStageScreen(deps: CampScreenDeps, toast: Toast, story?: StoryViewer): CampScreen {
  const { ctx } = deps;
  const meta = ctx.meta;
  const f = createScreenFrame(deps.host, "nst-st", () => deps.requestClose());
  f.body.innerHTML = `<div class="nst-st-main nst-camp-scroll">
      <div class="nst-st-chips"></div>
      <div class="nst-st-band">
        <div class="nst-st-hex" tabindex="0"></div>
        <div class="nst-st-prog"></div>
        <div class="nst-st-cur"></div>
        <div class="nst-st-path"></div>
        <div class="nst-st-bossend"></div>
        <div class="nst-st-chlock"></div>
      </div>
      <div class="nst-st-cell foes"></div>
      <div class="nst-st-row">
        <div class="nst-st-cell stars"></div>
        <div class="nst-st-cell route"></div>
        <div class="nst-st-cell reward"></div>
        <div class="nst-st-cell depth"></div>
      </div>
      <div class="nst-st-cell nst-st-ms"></div>
    </div>
    <div class="nst-st-actions">
      <button type="button" class="nst-camp-btn ghost nst-st-train" data-train></button>
      <span class="nst-st-blurb"></span>
      <button type="button" class="nst-camp-btn nst-st-go"></button>
    </div>`;
  const q = <T extends HTMLElement>(sel: string): T => f.body.querySelector(sel) as T;
  const path = q<HTMLElement>(".nst-st-path");
  const blurb = q<HTMLElement>(".nst-st-blurb");
  const ms = q<HTMLElement>(".nst-st-ms");
  const main = q<HTMLElement>(".nst-st-main");
  const info = q<HTMLElement>(".nst-st-cell.depth");
  const go = q<HTMLButtonElement>(".nst-st-go");
  const train = q<HTMLButtonElement>(".nst-st-train");
  const left = q<HTMLElement>(".nst-st-band");
  const map = main;
  const chLock = q<HTMLElement>(".nst-st-chlock");
  const prog = q<HTMLElement>(".nst-st-prog");
  const route = q<HTMLElement>(".nst-st-cell.route");
  const foes = q<HTMLElement>(".nst-st-cell.foes");
  const chips = q<HTMLElement>(".nst-st-chips");
  const hex = q<HTMLElement>(".nst-st-hex");
  const cur = q<HTMLElement>(".nst-st-cur");
  const bossEnd = q<HTMLElement>(".nst-st-bossend");
  const starsCell = q<HTMLElement>(".nst-st-cell.stars");
  const rewardCell = q<HTMLElement>(".nst-st-cell.reward");

  const popup = createMilestonePopup(f.root);
  const tips = attachTips(f.root);

  let chapterIdx = 0;
  let selected = "";
  let msSel = 0;
  let holdKey = "";
  const depthSel = new Map<string, number>();
  const cache = new Map<HTMLElement, string>();
  const setHtml = (el: HTMLElement, html: string): void => {
    if (cache.get(el) === html) return;
    cache.set(el, html);
    el.innerHTML = html;
  };

  const chapter = (): ChapterDef => CHAPTERS[chapterIdx] ?? CHAPTERS[0]!;
  const chapterOpen = (ch: ChapterDef): boolean => ch.stages.length > 0 && meta.stageUnlocked(ch.stages[0]!);

  function latestChapter(): number {
    let idx = 0;
    CHAPTERS.forEach((c, i) => {
      if (chapterOpen(c)) idx = i;
    });
    return idx;
  }

  function setChapter(idx: number, dir = 0): void {
    const n = Math.max(0, Math.min(CHAPTERS.length - 1, idx));
    if (n === chapterIdx) return;
    chapterIdx = n;
    const ch = chapter();
    selected = defaultStage(ch);
    msSel = defaultMilestone(ch);
    render();
    if (dir !== 0) {
      map.classList.remove("slide-l", "slide-r");
      void map.offsetWidth;
      map.classList.add(dir > 0 ? "slide-l" : "slide-r");
    }
    path.scrollLeft = 0;
    main.scrollTop = 0;
  }

  function defaultStage(ch: ChapterDef): string {
    const open = ch.stages.filter((id) => meta.stageUnlocked(id));
    const notFull = open.find((id) => {
      const st = meta.stageRecord(id)?.stars ?? [];
      return !(st.length >= 3 && st.every(Boolean));
    });
    return notFull ?? open[open.length - 1] ?? ch.stages[0] ?? "";
  }

  function defaultMilestone(ch: ChapterDef): number {
    const have = meta.chapterStars(ch.id);
    const claimable = ch.milestones.findIndex((m) => have >= m.stars && !meta.milestoneClaimed(ch.id, m.stars));
    if (claimable >= 0) return claimable;
    const next = ch.milestones.findIndex((m) => !meta.milestoneClaimed(ch.id, m.stars));
    return next >= 0 ? next : Math.max(0, ch.milestones.length - 1);
  }

  function render(): void {
    const ch = chapter();
    setText(f.kicker, t("stage.chapter", { n: ch.id }));
    setText(f.title, chapterName(ch.id));
    f.close.setAttribute("aria-label", t("set.back"));
    setText(blurb, chapterBlurb(ch.id));
    renderChapters();
    const open = chapterOpen(ch);
    map.classList.toggle("locked", !open);
    setHtml(
      chLock,
      open
        ? ""
        : `<span class="nst-st-chlock-icon">${CAMP_ICONS.lock}</span><b>${escapeHtml(t("stage.chapterLocked", { n: ch.id }))}</b><span>${escapeHtml(
            t("stage.chapterNeed", { stage: prevStageOf(ch.stages[0] ?? "") }),
          )}</span>`,
    );

    let html = "";
    ch.stages.forEach((id, i) => {
      const open = meta.stageUnlocked(id);
      const rec = meta.stageRecord(id);
      const cls = `nst-st-node${open ? "" : " locked"}${id === selected ? " on" : ""}${rec && rec.clears > 0 ? " cleared" : ""}`;
      if (i > 0) html += `<i class="nst-st-link${rec && rec.clears > 0 ? " done" : open ? " open" : ""}"></i>`;
      html += `<button type="button" class="${cls}" data-stage="${id}" aria-label="${escapeHtml(stageName(id))}">
        ${id === selected ? `<i class="nst-st-pin" aria-hidden="true"></i>` : ""}<span class="nst-st-disc">${open ? `<b>${escapeHtml(id)}</b>` : CAMP_ICONS.lock}</span>
        ${moonsHtml(rec?.stars)}</button>`;
    });
    html += `<i class="nst-st-link tail"></i>`;
    setHtml(path, html);
    renderHexBoss(ch);

    renderProgress(ch);
    renderDetail();
    renderMilestones(ch);
  }

  function renderProgress(ch: ChapterDef): void {
    const total = ch.stages.length * 3;
    let cleared = 0;
    let deep = 0;
    for (const id of ch.stages) {
      const rec = meta.stageRecord(id);
      if (rec && rec.clears > 0) cleared++;
      deep = Math.max(deep, meta.depthCleared(id));
    }
    const tile = (cls: string, art: SealArt, value: string, label: string): string =>
      `<div class="nst-st-tile ${cls}" tabindex="0" data-tip="${escapeHtml(escapeHtml(label))}" aria-label="${escapeHtml(label)}">${sealArt(art)}<b>${escapeHtml(value)}</b></div>`;
    const deepText = meta.depthOpen() ? (deep > 0 ? t("depth.short", { n: deep }) : "0") : "—";
    setHtml(
      prog,
      tile("stars", "badge", `${meta.chapterStars(ch.id)}/${total}`, t("stage.progStars")) +
        `<i class="nst-st-sep"></i>` +
        tile("clear", "check", `${cleared}/${ch.stages.length}`, t("stage.progCleared")) +
        `<i class="nst-st-sep"></i>` +
        tile("deep", "gem", deepText, t("stage.progDeep")),
    );
  }

  function renderHexBoss(ch: ChapterDef): void {
    setHtml(hex, `<small>${escapeHtml(t("stage.chWord"))}</small><b>${ch.id}</b>`);
    hex.dataset.tip = `<b>${escapeHtml(chapterName(ch.id))}</b>${escapeHtml(t("stage.chapter", { n: ch.id }))}`;
    const last = ch.stages[ch.stages.length - 1] ?? "";
    const bossId = [...(STAGES[last]?.rooms ?? [])].reverse().find((r) => r.kind === "boss")?.fixed?.[0]?.archetype ?? "";
    const known = bossId !== "" && meta.enemyKills(bossId) > 0;
    const url = known ? codexImageUrl(bossId) : "";
    const ok = url ? imageKnown(url) : false;
    if (url && ok === undefined) {
      void probeImage(url).then(() => {
        if (f.isOpen()) renderHexBoss(chapter());
      });
    }
    const face = ok === true ? `<img src="${url}" alt="" draggable="false">` : (ROOM_MARKS.boss ?? "");
    const name = known ? enemyLabel(bossId) : t("stage.foeUnknown");
    const tip = `<b>${escapeHtml(t("stage.finalBoss"))}</b>${escapeHtml(name)}`;
    setHtml(bossEnd, `<span class="nst-st-bossface${known ? "" : " unknown"}" tabindex="0" data-tip="${escapeHtml(tip)}">${face}</span>`);
  }

  function renderRoute(): void {
    const stage = STAGES[selected];
    if (!stage) {
      setHtml(route, "");
      return;
    }
    let elites = 0;
    let waves = 0;
    const bossId = [...stage.rooms].reverse().find((r) => r.kind === "boss")?.fixed?.[0]?.archetype ?? "";
    const bossUrl = bossId && meta.enemyKills(bossId) > 0 ? codexImageUrl(bossId) : "";
    const roomChips = stage.rooms
      .map((r, i) => {
        waves += r.waves;
        if (r.kind === "elite") elites++;
        const tip = `<b>${escapeHtml(t("run.banner.room", { n: i + 1 }))}</b>${escapeHtml(t(`stage.room.${r.kind}`))}`;
        let face = `<svg viewBox="0 0 48 48" aria-hidden="true">${GLYPH.swords}</svg>`;
        if (r.kind === "elite") face = ROOM_MARKS.elite ?? face;
        if (r.kind === "boss") face = bossUrl && imageKnown(bossUrl) === true ? `<img src="${bossUrl}" alt="" draggable="false">` : (ROOM_MARKS.boss ?? face);
        return `<span class="nst-st-room ${r.kind}" tabindex="0" data-tip="${escapeHtml(tip)}">${face}</span>`;
      })
      .join(`<i class="nst-st-room-link"></i>`);
    const bosses = stage.rooms.filter((r) => r.kind === "boss").length;
    setHtml(
      route,
      box(
        `${escapeHtml(t("stage.routeShort"))}<em class="nst-st-boxsub">${escapeHtml(t("stage.routeSum", { rooms: stage.rooms.length, elites, bosses, waves }))}</em>`,
        `<div class="nst-st-rooms">${roomChips}</div>`,
      ),
    );
  }

  let foeProbe = false;
  function renderFoes(): void {
    const stage = STAGES[selected];
    if (!stage) {
      setHtml(foes, "");
      return;
    }
    const ids = new Set<string>();
    for (const r of stage.rooms) {
      for (const k of Object.keys(r.pool)) ids.add(k);
      for (const fx of r.fixed ?? []) ids.add(fx.archetype);
    }
    const rankOrder: Record<string, number> = { normal: 0, elite: 1, boss: 2 };
    const list = [...ids]
      .filter((id) => CODEX_ENEMY[id])
      .sort((a, b) => (rankOrder[CODEX_ENEMY[a]!.rank] ?? 0) - (rankOrder[CODEX_ENEMY[b]!.rank] ?? 0));
    let need = false;
    const hpMul = stage.baseHpMul * depthScale(curDepth(selected)).hp;
    const cards = list
      .map((id) => {
        const e = CODEX_ENEMY[id]!;
        const known = meta.enemyKills(id) > 0;
        let face = CAMP_ICONS.beast;
        if (known) {
          const url = codexImageUrl(id);
          const ok = imageKnown(url);
          if (ok === true) face = `<img src="${url}" alt="" draggable="false">`;
          else if (ok === undefined) need = true;
        }
        const name = known ? enemyLabel(id) : t("stage.foeUnknown");
        const base = (ENEMIES as Record<string, EnemyStats>)[id]?.maxHp ?? 0;
        const hp = known && base > 0 ? groupNumber(Math.round(base * hpMul)) : "???";
        const rank = e.rank !== "normal" ? ` · ${t(`stage.rank.${e.rank}`)}` : "";
        const tip = `<b>${escapeHtml(name)}</b><span class="hp">HP ${escapeHtml(hp)}</span>${escapeHtml(rank)}`;
        return `<div class="nst-st-foe rank-${e.rank}${known ? "" : " unknown"}" tabindex="0" data-tip="${escapeHtml(tip)}" aria-label="${escapeHtml(name)}"><span class="nst-st-foe-face">${face}</span>${
          e.rank !== "normal" ? `<em>${escapeHtml(t(`stage.rank.${e.rank}`))}</em>` : ""
        }</div>`;
      })
      .join("");
    setHtml(foes, box(`${escapeHtml(t("stage.foes"))}<em class="nst-st-boxsub">${list.length}</em>`, `<div class="nst-st-foelist">${cards}</div>`));
    if (need && !foeProbe) {
      foeProbe = true;
      void Promise.all(list.filter((id) => meta.enemyKills(id) > 0).map((id) => probeImage(codexImageUrl(id)))).then(() => {
        foeProbe = false;
        if (f.isOpen()) renderFoes();
      });
    }
  }

  function renderChapters(): void {
    const fresh = !tutorialDone();
    train.classList.toggle("fresh", fresh);
    train.title = t("set.tutorialNote");
    setHtml(train, `${CAMP_ICONS.play}<span>${escapeHtml(t("set.tutorialReplay"))}</span>`);
    let html = `<div class="nst-st-chs" role="tablist">`;
    CHAPTERS.forEach((c, i) => {
      const open = chapterOpen(c);
      const label = t("stage.chapterShort", { n: c.id });
      html += `<button type="button" role="tab" class="nst-st-ch${i === chapterIdx ? " on" : ""}${open ? "" : " locked"}" data-ch="${i}"
        aria-label="${escapeHtml(open ? `${label}, ${chapterName(c.id)}` : t("stage.chapterLocked", { n: c.id }))}" aria-selected="${i === chapterIdx}">
        <span class="nst-st-chdisc"><b>${c.id}</b>${open ? "" : `<i>${CAMP_ICONS.lock}</i>`}</span><small>${escapeHtml(label)}</small></button>`;
    });
    setHtml(f.headExtra, html + `</div>`);
  }

  function renderDetail(): void {
    renderRoute();
    renderFoes();
    const stage = STAGES[selected];
    if (!stage) {
      setHtml(info, "");
      return;
    }
    const open = meta.stageUnlocked(selected);
    const rec = meta.stageRecord(selected);
    const head: string[] = [];
    if (!open) {
      head.push(
        `<span class="nst-st-chip lock" tabindex="0" data-tip="${escapeHtml(escapeHtml(t("stage.lockedHint", { prev: prevStageOf(selected) })))}">${CAMP_ICONS.lock}<span>${escapeHtml(t("stage.locked"))}</span></span>`,
      );
    } else {
      const best = rec && rec.bestTicks > 0 ? formatTicks(rec.bestTicks) : t("stage.noRecord");
      head.push(`<span class="nst-st-chip rec">${sealArt("hourglass")}<span>${escapeHtml(t("stage.record"))}</span><b>${escapeHtml(best)}</b></span>`);
      if (rec && rec.clears > 0) head.push(`<span class="nst-st-chip plain"><span>${escapeHtml(t("stage.clears", { n: rec.clears }))}</span></span>`);
    }
    for (const id of stage.traits) {
      const tip = `<b>${escapeHtml(traitName(id))}</b>${escapeHtml(traitDesc(id))}`;
      head.push(`<span class="nst-st-chip trait" tabindex="0" data-tip="${escapeHtml(tip)}">${sealHtml(traitGlyph(id))}<span>${escapeHtml(traitName(id))}</span></span>`);
    }
    setHtml(chips, head.join(`<i class="nst-st-chipsep"></i>`));
    let stars = "";
    stage.stars.forEach((c, i) => {
      const on = rec?.stars[i] === true;
      stars += `<div class="nst-st-star${on ? " on" : ""}">${sealArt("badge", on ? "" : "dim")}<span>${escapeHtml(starText(c))}</span></div>`;
    });
    setHtml(starsCell, box(escapeHtml(t("stage.stars")), stars));
    setHtml(rewardCell, rewardBox(stage.dropTier + depthDropTierAdd(curDepth(selected))));
    setHtml(
      info,
      depthHtml(selected, open) ||
        box(escapeHtml(t("depth.title")), `<div class="nst-st-deeplock">${CAMP_ICONS.lock}<span>${escapeHtml(t("stage.lockedHint", { prev: prevStageOf(selected) }))}</span></div>`),
    );
    setHtml(cur, `<small>${escapeHtml(t("stage.current"))}</small><b>${escapeHtml(selected)}</b>`);
    cur.title = stageName(selected);
    const dep = curDepth(selected);
    setText(go, open ? (dep > 0 ? t("depth.go", { n: dep }) : t("stage.go")) : t("stage.locked"));
    go.classList.toggle("deep", open && dep > 0);
    go.disabled = !open;
    go.classList.toggle("off", !open);
  }

  function curDepth(id: string): number {
    const max = meta.depthUnlocked(id);
    const want = depthSel.get(id);
    return Math.max(0, Math.min(max, want ?? 0));
  }

  function pct(x: number): string {
    return `${Math.round(x * 100)}%`;
  }

  function box(title: string, body: string, cls = "", attrs = ""): string {
    return `<section class="nst-st-box${cls ? ` ${cls}` : ""}"${attrs}><header class="nst-st-boxhead">${title}</header><div class="nst-st-boxbody">${body}</div></section>`;
  }

  function rewardBox(tier: number): string {
    const row = DROP_TABLE[Math.max(0, Math.min(DROP_TABLE.length - 1, tier))] ?? [1];
    const sum = row.reduce((a, b) => a + b, 0) || 1;
    const share = RARITIES.map((r, i) => ({ r, p: (row[i] ?? 0) / sum }));
    const top = [...share].sort((a, b) => b.p - a.p).slice(0, 2).sort((a, b) => RARITIES.indexOf(a.r) - RARITIES.indexOf(b.r));
    const legend = share[RARITIES.indexOf("legend")]?.p ?? 0;
    const a = rarityName(top[0]?.r ?? "common");
    const b = rarityName(top[1]?.r ?? "fine");
    const text =
      legend > 0 ? t("stage.dropText", { a, b, chance: t(legend >= 0.08 ? "stage.chanceHigh" : "stage.chanceLow") }) : t("stage.dropNoLegend", { a, b });
    const fmt = (p: number): string => (p > 0 && p < 0.01 ? "<1%" : `${Math.round(p * 100)}%`);
    const color = (r: Rarity): string => `var(--r-${r})`;
    const bar = share
      .filter((s) => s.p > 0)
      .map((s) => `<i style="flex:${s.p.toFixed(4)};--c:${color(s.r)}"></i>`)
      .join("");
    const table = `<b>${escapeHtml(t("stage.dropRates"))}</b><table>${share
      .map((s) => `<tr><td><i style="--c:${color(s.r)}"></i>${escapeHtml(rarityName(s.r))}</td><td>${fmt(s.p)}</td></tr>`)
      .join("")}</table>`;
    const head = `${escapeHtml(t("stage.drop"))}<span class="nst-st-infoic" aria-hidden="true">i</span>`;
    return box(head, `<div class="nst-st-rbar">${bar}</div><div class="nst-st-drop">${escapeHtml(text)}</div>`, "nst-st-reward", ` tabindex="0" data-tip="${escapeHtml(table)}"`);
  }

  function depthHtml(id: string, open: boolean): string {
    if (!open) return "";
    if (!meta.depthOpen()) {
      return box(escapeHtml(t("depth.title")), `<div class="nst-st-deeplock">${CAMP_ICONS.lock}<span>${escapeHtml(t("depth.lockedHint", { stage: finalStageId() }))}</span></div>`);
    }
    const max = meta.depthUnlocked(id);
    if (max <= 0) {
      return box(escapeHtml(t("depth.title")), `<div class="nst-st-deeplock">${CAMP_ICONS.lock}<span>${escapeHtml(t("depth.clearFirst"))}</span></div>`);
    }
    const d = curDepth(id);
    const best = meta.depthCleared(id);
    const sc = depthScale(d);
    let fx = "";
    if (d > 0) {
      const rows: [string, string, string][] = [
        [t("depth.fx.hp"), `+${pct(sc.hp - 1)}`, "bad"],
        [t("depth.fx.dmg"), `+${pct(sc.damage - 1)}`, "bad"],
        [t("depth.fx.speed"), `+${pct(sc.speed - 1)}`, "bad"],
        [t("depth.fx.heal"), `-${pct(1 - sc.heal)}`, "bad"],
        [t("depth.fx.loot"), `+${pct(depthLootMul(d) - 1)}`, "good"],
      ];
      const drop = depthDropTierAdd(d);
      if (drop > 0) rows.push([t("depth.fx.drop"), `+${drop}`, "good"]);
      const extra = depthExtraItems(d);
      if (extra > 0) rows.push([t("depth.fx.items"), `+${extra}`, "good"]);
      fx = `<dl class="nst-st-deepfx">${rows.map(([k, v, c]) => `<div class="${c}"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join("")}</dl>`;
      if (d > best) fx += `<div class="nst-st-deepfirst">${CAMP_ICONS.crystal}<span>${escapeHtml(t("depth.firstBonus", { c: depthFirstClearCrystal(d), s: depthFirstClearShard(d) }))}</span></div>`;
    } else fx = `<div class="nst-st-deepnote">${escapeHtml(t("depth.zeroNote"))}</div>`;
    return box(
      escapeHtml(t("depth.title")),
      `<div class="nst-st-deep${d > 0 ? " on" : ""}">
        <button type="button" class="nst-st-deepbtn" data-depth="-1"${d <= 0 ? " disabled" : ""} aria-label="${escapeHtml(t("depth.less"))}">−</button>
        <div class="nst-st-deepval"><b>${d > 0 ? escapeHtml(t("depth.level", { n: d })) : escapeHtml(t("depth.none"))}</b>
          <small>${escapeHtml(best > 0 ? t("depth.best", { n: best, max: DEPTH_MAX }) : t("depth.bestNone", { max: DEPTH_MAX }))}</small></div>
        <button type="button" class="nst-st-deepbtn" data-depth="1"${d >= max ? " disabled" : ""} aria-label="${escapeHtml(t("depth.more"))}">+</button>
      </div>${fx}`,
    );
  }

  function rewardLine(m: StarMilestone): string {
    let html = "";
    if (m.gold) html += costHtml("gold", m.gold);
    if (m.crystal) html += costHtml("crystal", m.crystal);
    if (m.shard) html += costHtml("shard", m.shard);
    if (m.item) html += `<span class="nst-st-msitem nst-camp-rar-${m.item} nst-camp-rar-text">${escapeHtml(t("stage.item", { rarity: rarityName(m.item) }))}</span>`;
    return html;
  }

  function renderMilestones(ch: ChapterDef): void {
    const total = ch.stages.length * 3;
    const have = meta.chapterStars(ch.id);
    const max = Math.max(1, ch.milestones[ch.milestones.length - 1]?.stars ?? total);
    const isClaimed = (stars: number): boolean => meta.milestoneClaimed(ch.id, stars) && holdKey !== `${ch.id}:${stars}`;
    let nodes = "";
    ch.milestones.forEach((m, i) => {
      const claimed = isClaimed(m.stars);
      const ready = !claimed && have >= m.stars;
      const cls = `nst-st-msnode${claimed ? " claimed" : ""}${ready ? " ready" : ""}${i === msSel ? " on" : ""}`;
      const label = `${t("stage.milestone", { n: m.stars })}, ${claimed ? t("stage.claimed") : ready ? t("stage.claim") : t("stage.need", { n: m.stars - have })}`;
      nodes += `<button type="button" class="${cls}" data-ms="${i}" style="left:${(m.stars / max) * 100}%" aria-label="${escapeHtml(label)}">
        <span class="nst-st-msdisc">${claimed ? sealArt("check", "ok") : sealHtml(GLYPH.gift)}</span><b>${m.stars}</b></button>`;
    });
    const sel = ch.milestones[msSel];
    let foot = "";
    if (sel) {
      const claimed = isClaimed(sel.stars);
      const ready = !claimed && have >= sel.stars;
      foot = `<div class="nst-st-msinfo"><span class="nst-st-mstitle">${t("stage.milestone", { n: sel.stars })}</span><span class="nst-st-msrew">${rewardLine(sel)}</span></div>`;
      if (claimed) foot += `<span class="nst-st-msdone">${CAMP_ICONS.check}${t("stage.claimed")}</span>`;
      else if (ready) foot += `<button type="button" class="nst-camp-btn small nst-st-claim" data-claim="${sel.stars}">${t("stage.claim")}</button>`;
      else foot += `<span class="nst-st-msneed">${t("stage.need", { n: sel.stars - have })}</span>`;
    }
    setHtml(
      ms,
      box(
        `${t("stage.milestones")}<small class="nst-st-mshint">${t("stage.msHint")}</small><span class="nst-st-mscount">${sealArt("badge")}<b>${have}</b> / ${total}</span>`,
        `<div class="nst-st-msgrid"><div class="nst-st-mstrack"><i class="nst-st-msbar"><i style="width:${Math.min(100, (have / max) * 100)}%"></i></i>${nodes}</div><div class="nst-st-msfoot">${foot}</div></div>`,
      ),
    );
  }

  path.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-stage]");
    if (!b?.dataset.stage) return;
    selected = b.dataset.stage;
    render();
  });
  function claim(stars: number): void {
    if (popup.isOpen()) return;
    const ch = chapter();
    const m = ch.milestones.find((x) => x.stars === stars);
    const firstNewUid = meta.data.nextUid;
    const key = `${ch.id}:${stars}`;
    holdKey = key;
    const r = meta.claimMilestone(ch.id, stars);
    if (!r.ok || !m) {
      holdKey = "";
      toast.show(failText(r.ok ? "notFound" : r.reason), true);
      render();
      return;
    }
    const item = m.item ? meta.data.items.find((it) => it.uid >= firstNewUid) : undefined;
    render();
    popup.show(
      { chapterId: ch.id, stars, gold: m.gold, crystal: m.crystal, shard: m.shard, ...(m.item ? { itemRarity: m.item } : {}), ...(item ? { item } : {}) },
      () => {
        if (holdKey !== key) return;
        holdKey = "";
        if (!f.isOpen()) return;
        render();
        stampClaimed(ch.id, stars);
      },
    );
  }

  function stampClaimed(chapterId: number, stars: number): void {
    if (chapter().id !== chapterId) return;
    const idx = chapter().milestones.findIndex((m) => m.stars === stars);
    const node = ms.querySelector<HTMLElement>(`.nst-st-msnode[data-ms="${idx}"]`);
    const disc = node?.querySelector<HTMLElement>(".nst-st-msdisc");
    if (!node || !disc) return;
    node.focus({ preventScroll: true });
    slam(disc, { from: 2.2, rot: -8, ms: 380 });
    window.setTimeout(() => {
      if (!disc.isConnected) return;
      ringAt(disc, { color: JUICE_COLORS.crimson, from: 12, to: 46, ms: 420, width: 2.5 });
      burstAt(disc, { colors: [JUICE_COLORS.crimson, JUICE_COLORS.blood], count: 10, speed: [80, 200], life: [0.3, 0.6], size: [2, 4], kinds: ["ink", "dot"], radius: 10, gravity: 200 });
      playUi("stamp", 0.45);
    }, 200);
  }

  ms.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const btn = el.closest<HTMLElement>("[data-claim]");
    if (btn) {
      claim(Number(btn.dataset.claim));
      return;
    }
    const node = el.closest<HTMLElement>("[data-ms]");
    if (!node) return;
    msSel = Number(node.dataset.ms);
    const ch = chapter();
    const m = ch.milestones[msSel];
    if (m && !meta.milestoneClaimed(ch.id, m.stars) && meta.chapterStars(ch.id) >= m.stars) claim(m.stars);
    else renderMilestones(ch);
  });
  info.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-depth]");
    if (!b || b.disabled) return;
    const max = meta.depthUnlocked(selected);
    depthSel.set(selected, Math.max(0, Math.min(max, curDepth(selected) + Number(b.dataset.depth))));
    playUi("click", 0.5);
    renderDetail();
  });
  go.addEventListener("click", () => {
    if (!STAGES[selected] || !meta.stageUnlocked(selected)) return;
    const id = selected;
    const depth = curDepth(id);
    deps.requestClose();
    const intro = `ch${chapterOfStage(id)?.id ?? 0}Intro`;
    if (story?.shouldShow(intro)) void story.play(intro).then(() => ctx.actions.startRun(id, depth));
    else ctx.actions.startRun(id, depth);
  });

  train.addEventListener("click", () => {
    deps.requestClose();
    ctx.actions.startRun(TUTORIAL_STAGE.id);
  });
  f.headExtra.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-ch]");
    if (!b) return;
    const idx = Number(b.dataset.ch);
    setChapter(idx, idx - chapterIdx);
  });
  let swipe: { id: number; x: number; y: number } | null = null;
  let swallowClick = false;
  left.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest(".nst-st-path") && path.scrollWidth > path.clientWidth + 2) return;
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  left.addEventListener("pointerup", (e) => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false), 0);
    setChapter(chapterIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
  left.addEventListener("pointercancel", () => (swipe = null));
  left.addEventListener(
    "click",
    (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    },
    { capture: true },
  );

  const offs = [
    meta.onChange(() => {
      if (f.isOpen()) render();
    }),
    onLangChange(() => {
      if (f.isOpen()) render();
    }),
  ];

  return {
    open(): void {
      chapterIdx = latestChapter();
      const ch = chapter();
      if (!selected || !ch.stages.includes(selected) || !meta.stageUnlocked(selected)) selected = defaultStage(ch);
      msSel = defaultMilestone(ch);
      render();
      f.setOpen(true);
      main.scrollTop = 0;
    },
    close(): void {
      tips.hide();
      popup.hide();
      f.setOpen(false);
    },
    isOpen: () => f.isOpen(),
    handleEscape(): boolean {
      if (!popup.isOpen()) return false;
      popup.hide();
      return true;
    },
    dispose(): void {
      for (const off of offs) off();
      tips.dispose();
      popup.dispose();
      f.root.remove();
    },
  };
}
