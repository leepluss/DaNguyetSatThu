import "../equipment/kit";
import "./strings";
import "./sigil.css";
import { BRANCH_INFO, SIGIL_NODES, SIGILS, type SigilBranch, type SigilNode } from "../../../data/sigils";
import type { StatKey, StatSheet } from "../../../data/metaStats";
import type { MetaApi } from "../../../meta/types";
import { onLangChange, t, tData } from "../../i18n";
import { glyphArtHtml, preloadArt } from "../art";
import type { CampScreen, CampScreenDeps, CampScreenFactory } from "../types";
import {
  ICON,
  costHtml,
  createFrame,
  esc,
  failText,
  fmtNum,
  holdRepeat,
  nonZeroStats,
  pillHtml,
  setHtml,
  statName,
  statValue,
  type Frame,
} from "../equipment/kit";
import { SigilBoard, canEngrave, nodeState } from "./board";
import { BRANCH_GLYPH } from "./glyphs";
import { CAPSTONES, blockers, engravePlan, levelsOf, shardSources, shardSpent, shardToFinish } from "./plan";

const ARM_MS = 2600;
const QUEUE_N = 3;

function nodeName(n: SigilNode): string {
  return tData("sigil", n.id, "name", n.name);
}

function branchName(n: SigilNode): string {
  return branchLabel(n.branch);
}

function branchLabel(b: SigilBranch): string {
  return tData("branch", b, "name", BRANCH_INFO[b].name);
}

const BRANCHES: SigilBranch[] = ["core", "attack", "defense", "vitality", "recovery", "special"];
const BRANCH_NODES = Object.fromEntries(BRANCHES.map((b) => [b, SIGIL_NODES.filter((n) => n.branch === b)])) as Record<
  SigilBranch,
  SigilNode[]
>;
const TOTAL_MAX = SIGIL_NODES.reduce((a, n) => a + n.maxLevel, 0);

function glyphHtml(n: SigilNode): string {
  return `${glyphArtHtml(n.id)}${BRANCH_GLYPH[n.branch]}`;
}

function treeSheet(meta: MetaApi): StatSheet {
  const s: StatSheet = {};
  for (const n of SIGIL_NODES) {
    const lv = meta.sigilLevel(n.id);
    if (lv > 0) s[n.stat] = (s[n.stat] ?? 0) + lv * n.perLevel;
  }
  return s;
}

class SigilScreen implements CampScreen {
  private readonly meta: MetaApi;
  private readonly f: Frame;
  private readonly board: SigilBoard;
  private readonly side: HTMLElement;
  private readonly sideBody: HTMLElement;
  private readonly bEngrave: HTMLButtonElement;
  private readonly bDeselect: HTMLButtonElement;
  private readonly stopHold: () => void;
  private readonly unsubs: (() => void)[] = [];
  private readonly fCap: HTMLElement;
  private readonly fSrc: HTMLElement;
  private readonly fQueue: HTMLElement;
  private selected: string | null = null;
  private lastLevel = -1;
  private autoArmed = false;
  private autoTimer: ReturnType<typeof setTimeout> | null = null;
  private bulk = false;

  constructor(deps: CampScreenDeps) {
    this.meta = deps.ctx.meta;
    this.f = createFrame(deps.host, "nst-sg-screen", () => deps.requestClose());
    this.board = new SigilBoard(this.f.body, (id) => this.pick(id));
    this.board.el.classList.add("nst-eq-panel");
    const float = (cls: string): HTMLElement => {
      const el = document.createElement("div");
      el.className = `nst-sg-float ${cls}`;
      this.board.el.appendChild(el);
      return el;
    };
    this.fCap = float("nst-sg-cap");
    this.fSrc = float("nst-sg-src");
    this.fQueue = float("nst-sg-queue");
    this.board.onLayout = () => {
      if (this.f.isOpen()) this.fitFloats();
    };
    this.board.el.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>(".nst-sg-float [data-pick]");
      if (b?.dataset.pick) this.select(b.dataset.pick);
    });

    const side = document.createElement("aside");
    side.className = "nst-sg-side nst-eq-panel";
    side.innerHTML = `<button type="button" class="nst-sg-desel">${ICON.close}</button>
      <div class="nst-sg-sbody nst-eq-scroll"></div>
      <div class="nst-sg-acts"><button type="button" class="nst-eq-btn main nst-sg-engrave"></button></div>`;
    this.f.body.appendChild(side);
    this.side = side;
    this.sideBody = side.querySelector(".nst-sg-sbody") as HTMLElement;
    this.bEngrave = side.querySelector(".nst-sg-engrave") as HTMLButtonElement;
    this.bDeselect = side.querySelector(".nst-sg-desel") as HTMLButtonElement;
    this.bDeselect.addEventListener("click", () => this.pick(null));
    this.sideBody.addEventListener("click", (e) => {
      const tgt = e.target as HTMLElement;
      const act = tgt.closest<HTMLElement>("[data-act]")?.dataset.act;
      if (act === "suggest") return this.suggest();
      if (act === "auto") return this.autoEngrave();
      const b = tgt.closest<HTMLElement>("[data-branch]");
      if (b?.dataset.branch) this.pickBranch(b.dataset.branch as SigilBranch);
    });
    this.stopHold = holdRepeat(this.bEngrave, () => this.engrave());
    preloadArt();

    this.unsubs.push(this.meta.onChange(() => this.changed()));
    this.unsubs.push(onLangChange(() => this.changed()));
  }

  open(): void {
    this.f.setOpen(true);
    this.render();
  }

  close(): void {
    this.f.setOpen(false);
    this.stopHold();
    this.disarm();
    this.selected = null;
    this.lastLevel = -1;
  }

  isOpen(): boolean {
    return this.f.isOpen();
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    this.stopHold();
    this.disarm();
    this.board.dispose();
    this.f.root.remove();
  }

  private changed(): void {
    if (this.f.isOpen() && !this.bulk) this.render();
  }

  private select(id: string): void {
    if (this.selected === id) return;
    this.pick(id);
  }

  private suggest(): void {
    const lv = levelsOf(this.meta);
    const step = engravePlan(lv, this.meta.data.shard, 1)[0] ?? engravePlan(lv, Infinity, 1)[0];
    if (step) this.select(step.id);
  }

  private disarm(): void {
    if (this.autoTimer) clearTimeout(this.autoTimer);
    this.autoTimer = null;
    if (this.autoArmed) {
      this.autoArmed = false;
      if (this.f.isOpen()) this.render();
    }
  }

  private autoEngrave(): void {
    const plan = engravePlan(levelsOf(this.meta), this.meta.data.shard);
    if (plan.length === 0) {
      this.f.toast.show(t("sg.q.none"));
      return;
    }
    if (!this.autoArmed) {
      this.autoArmed = true;
      this.autoTimer = setTimeout(() => this.disarm(), ARM_MS);
      this.render();
      return;
    }
    if (this.autoTimer) clearTimeout(this.autoTimer);
    this.autoTimer = null;
    this.autoArmed = false;
    let n = 0;
    let cost = 0;
    this.bulk = true;
    try {
      for (const s of plan) {
        if (!this.meta.upgradeSigil(s.id).ok) break;
        n++;
        cost += s.cost;
      }
    } finally {
      this.bulk = false;
    }
    this.render();
    this.f.toast.show(t("sg.plan.autoDone", { n, cost: fmtNum(cost, 0) }), "good");
  }

  private pick(id: string | null): void {
    if (id !== this.selected) {
      this.stopHold();
      this.lastLevel = -1;
    }
    this.selected = id === this.selected ? null : id;
    this.render();
  }

  private pickBranch(b: SigilBranch): void {
    const nodes = BRANCH_NODES[b];
    const pick =
      nodes.find((n) => nodeState(this.meta, n) !== "max" && canEngrave(this.meta, n)) ??
      nodes.find((n) => {
        const st = nodeState(this.meta, n);
        return st === "open" || st === "has";
      }) ??
      nodes[0];
    if (pick) this.pick(pick.id);
  }

  private engrave(): boolean {
    if (!this.selected) return false;
    const id = this.selected;
    const r = this.meta.upgradeSigil(id);
    if (!r.ok) {
      this.f.toast.show(failText(r));
      return false;
    }
    const n = SIGILS[id];
    if (n && this.meta.sigilLevel(id) >= n.maxLevel) this.f.toast.show(t("sg.maxedToast", { name: nodeName(n) }), "good");
    return true;
  }

  private render(): void {
    const meta = this.meta;
    if (this.f.title.textContent !== t("sg.title")) this.f.title.textContent = t("sg.title");
    this.f.close.setAttribute("aria-label", t("campkit.close"));
    this.bDeselect.setAttribute("aria-label", t("sg.closeDetail"));
    setHtml(this.f.pills, pillHtml("shard", fmtNum(meta.data.shard, 0), t("campkit.shard")));
    this.board.update(meta, this.selected);
    this.renderSide();
    this.renderFloats();
    this.fitFloats();
  }

  private fitFloats(): void {
    const bw = this.board.el.clientWidth;
    const bh = this.board.el.clientHeight;
    const taken = this.board.obstacles();
    for (const el of [this.fCap, this.fSrc, this.fQueue]) {
      const l = el.offsetLeft;
      const t = el.offsetTop;
      const r = l + el.offsetWidth;
      const b = t + el.offsetHeight;
      const fits =
        bw > 0 && el.offsetWidth > 0 && l >= 0 && t >= 0 && r <= bw && b <= bh && !taken.some((o) => o.l < r && o.r > l && o.t < b && o.b > t);
      if (el.classList.contains("on") !== fits) el.classList.toggle("on", fits);
      if (fits) taken.push({ l, t, r, b });
    }
  }

  private renderFloats(): void {
    const meta = this.meta;
    const lv = levelsOf(meta);
    const sel = this.selected;

    const caps = CAPSTONES.map((n) => {
      const l = lv[n.id] ?? 0;
      const st = nodeState(meta, n);
      const need = st === "locked" ? blockers(lv, n).length : 0;
      const status = st === "max" ? t("sg.cap.full") : st === "locked" ? t("sg.cap.need", { n: need }) : t("sg.cap.open");
      return `<button type="button" class="nst-sg-crow ${st}${n.id === sel ? " sel" : ""}" data-pick="${n.id}" title="${esc(status)}" style="--bc:${BRANCH_INFO[n.branch].color};--p:${((l / n.maxLevel) * 100).toFixed(1)}">
          <span class="ic">${glyphHtml(n)}</span>
          <span class="tx"><b>${esc(nodeName(n))}</b><i>${esc(statName(n.stat))} ${statValue(n.stat, n.perLevel * n.maxLevel)}</i></span>
          <span class="st"><b>${st === "locked" ? ICON.lock : ""}${l}/${n.maxLevel}</b><i>${st === "locked" ? esc(t("sg.cap.lockN", { n: need })) : st === "max" ? "★" : ""}</i></span>
        </button>`;
    }).join("");
    setHtml(
      this.fCap,
      `<div class="nst-sg-fhead"><b>${esc(t("sg.cap.title"))}</b><span>${esc(t("sg.cap.sub"))}</span></div>${caps}`,
    );

    const s = shardSources(meta);
    const chip = (k: string, v: string, cls = ""): string =>
      `<span class="nst-sg-chip${cls ? ` ${cls}` : ""}" title="${esc(k)} ${esc(v)}"><span>${esc(k)}</span><b>${esc(v)}</b></span>`;
    const extra: string[] = [];
    if (s.milestones > 0) extra.push(chip(t("sg.src.ms"), `+${fmtNum(s.milestones, 0)}`, "good"));
    if (s.starsLeft > 0) extra.push(chip(t("sg.src.stars", { n: s.starsLeft }), `+${fmtNum(s.starsLeft * s.star, 0)}`, "pot"));
    if (s.depthOpen && s.depthLeft > 0) extra.push(chip(t("sg.src.deep"), `+${fmtNum(s.depthLeft, 0)}`, "pot"));
    const chips =
      chip(t("sg.src.elite"), `+${s.elite}`) +
      chip(t("sg.src.win"), `+${s.victory}`) +
      chip(t("sg.src.star"), `+${s.star}`) +
      chip(t("sg.src.depth"), t("sg.src.depthV", { n: s.depthPer })) +
      extra.slice(0, 2).join("");
    setHtml(
      this.fSrc,
      `<div class="nst-sg-fhead"><b>${ICON.shard}${esc(t("sg.src.title"))}</b></div><div class="nst-sg-chips" title="${esc(t("sg.src.note"))}">${chips}</div>`,
    );

    const steps = engravePlan(lv, Infinity, QUEUE_N);
    let budget = meta.data.shard;
    let ok = 0;
    const rows = steps
      .map((st) => {
        const n = SIGILS[st.id];
        if (!n) return "";
        const can = budget >= st.cost;
        if (can) {
          budget -= st.cost;
          ok++;
        } else budget = -1;
        return `<button type="button" class="nst-sg-qrow${can ? " ok" : ""}${st.id === sel ? " sel" : ""}" data-pick="${st.id}" style="--bc:${BRANCH_INFO[n.branch].color}">
            <span class="ic">${glyphHtml(n)}</span>
            <span class="tx"><b>${esc(nodeName(n))}</b><i>${esc(t("sg.q.lv", { lv: st.level }))} · ${esc(statName(n.stat))} ${statValue(n.stat, n.perLevel)}</i></span>
            ${costHtml("shard", st.cost, !can)}
          </button>`;
      })
      .join("");
    const foot = steps.length === 0 ? t("sg.q.done") : ok > 0 ? t("sg.q.ok", { n: ok }) : t("sg.q.none");
    this.fQueue.title = t("sg.q.sub");
    setHtml(
      this.fQueue,
      `<div class="nst-sg-fhead"><b>${esc(t("sg.q.title"))}</b><span class="${ok > 0 ? "good" : ""}">${esc(foot)}</span></div>${rows}`,
    );
  }

  private planHtml(): string {
    const meta = this.meta;
    const lv = levelsOf(meta);
    const left = shardToFinish(lv);
    const spent = shardSpent(lv);
    if (left <= 0) return `<div class="nst-sg-sec">${esc(t("sg.plan.title"))}</div><p class="nst-sg-none good">${esc(t("sg.plan.full"))}</p>`;
    const plan = engravePlan(lv, meta.data.shard);
    const cost = plan.reduce((a, s) => a + s.cost, 0);
    const pct = (spent / Math.max(1, spent + left)) * 100;
    const auto =
      this.autoArmed && plan.length > 0
        ? `<span>${esc(t("sg.plan.autoArm", { n: plan.length }))}</span>${costHtml("shard", cost)}`
        : `<span>${esc(t("sg.plan.auto"))}</span>${plan.length > 0 ? `<b class="nst-sg-pn">${plan.length}</b>` : ""}`;
    return `<div class="nst-sg-sec">${esc(t("sg.plan.title"))}</div>
      <div class="nst-sg-plan">
        <span class="nst-sg-bar nst-sg-pbar"><i style="width:${pct.toFixed(1)}%"></i></span>
        <dl class="nst-sg-sum">
          <div><dt>${esc(t("sg.plan.spent"))}</dt><dd>${costHtml("shard", spent)}</dd></div>
          <div><dt>${esc(t("sg.plan.left"))}</dt><dd>${costHtml("shard", left)}</dd></div>
          <div><dt>${esc(t("sg.plan.now"))}</dt><dd class="${plan.length > 0 ? "good" : ""}">${esc(t("sg.plan.nowV", { n: plan.length }))}</dd></div>
        </dl>
        <div class="nst-sg-pacts">
          <button type="button" class="nst-eq-btn nst-sg-pbtn" data-act="suggest" title="${esc(t("sg.plan.suggestTitle"))}">${esc(t("sg.plan.suggest"))}</button>
          <button type="button" class="nst-eq-btn main nst-sg-pbtn${this.autoArmed ? " armed" : ""}${plan.length === 0 ? " dim" : ""}" data-act="auto" title="${esc(t("sg.plan.autoNote"))}">${auto}</button>
        </div>
      </div>`;
  }

  private overviewHtml(): string {
    const meta = this.meta;
    let total = 0;
    let rows = "";
    for (const b of BRANCHES) {
      const nodes = BRANCH_NODES[b];
      let lv = 0;
      let max = 0;
      let can = false;
      for (const m of nodes) {
        lv += meta.sigilLevel(m.id);
        max += m.maxLevel;
        if (!can && nodeState(meta, m) !== "max" && canEngrave(meta, m)) can = true;
      }
      total += lv;
      const first = nodes[0];
      if (!first) continue;
      rows += `<button type="button" class="nst-sg-br${can ? " can" : ""}${lv >= max ? " full" : ""}" data-branch="${b}" style="--bc:${BRANCH_INFO[b].color};--p:${((lv / max) * 100).toFixed(1)}">
          <span class="nst-sg-bric">${glyphHtml(first)}</span>
          <span class="nst-sg-brnm">${esc(branchLabel(b))}</span>
          <b class="nst-sg-brn">${lv}<i>/${max}</i></b>
        </button>`;
    }
    const totals = nonZeroStats(treeSheet(meta));
    const fx =
      totals.length === 0
        ? `<p class="nst-sg-none">${esc(t("sg.totalNone"))}</p>`
        : `<dl class="nst-sg-sum">${totals.map(([k, v]) => `<div><dt>${esc(statName(k))}</dt><dd>${statValue(k, v)}</dd></div>`).join("")}</dl>`;
    const core = SIGILS.core;
    return `<div class="nst-sg-intro">
        <div class="nst-sg-ihead">
          <span class="nst-sg-crest">${core ? glyphHtml(core) : BRANCH_GLYPH.core}</span>
          <div class="nst-sg-itext"><div class="nst-sg-sname">${esc(t("sg.loreTitle"))}</div>
          <div class="nst-sg-prog">${esc(t("sg.progress", { n: total, m: TOTAL_MAX }))}</div>
          <span class="nst-sg-bar"><i style="width:${((total / TOTAL_MAX) * 100).toFixed(1)}%"></i></span></div>
        </div>
        <div class="nst-sg-sec">${esc(t("sg.branches"))}</div>
        <div class="nst-sg-brs">${rows}</div>
        ${this.planHtml()}
        <div class="nst-sg-sec">${esc(t("sg.effects"))}</div>
        ${fx}
        <p class="nst-sg-lore">${esc(t("sg.lore"))}</p>
      </div>`;
  }

  private renderSide(): void {
    const n = this.selected ? SIGILS[this.selected] : undefined;
    this.side.classList.toggle("has", !!n);
    if (!n) {
      this.side.style.removeProperty("--bc");
      setHtml(this.sideBody, this.overviewHtml());
      return;
    }
    const meta = this.meta;
    const color = BRANCH_INFO[n.branch].color;
    if (this.side.style.getPropertyValue("--bc") !== color) this.side.style.setProperty("--bc", color);
    const lv = meta.sigilLevel(n.id);
    const st = nodeState(meta, n);
    const cost = meta.sigilCost(n.id);
    const bump = this.lastLevel >= 0 && lv > this.lastLevel;
    this.lastLevel = lv;
    const stat: StatKey = n.stat;
    const next = st === "max" ? "" : `<span class="nx">${esc(t("sg.next", { v: statValue(stat, n.perLevel * (lv + 1)) }))}</span>`;
    const effect = `<div class="nst-sg-fx">
        <div class="nst-sg-fxrow"><span class="k">${esc(statName(stat))}</span><b class="v${bump ? " bump" : ""}">${statValue(stat, n.perLevel * lv)}</b>${next}</div>
        <div class="nst-sg-per">${esc(t("sg.per", { per: statValue(stat, n.perLevel) }))}</div>
      </div>`;

    let html = `<div class="nst-sg-dhead">
        <span class="nst-sg-dorb${n.id === "core" ? " core" : ""}">${glyphHtml(n)}</span>
        <div class="nst-sg-dtext">
          <div class="nst-sg-sname">${esc(nodeName(n))}</div>
          <div class="nst-sg-branch">${esc(t("sg.branch", { name: branchName(n) }))}</div>
        </div>
      </div>
      <div class="nst-sg-lvrow"><b class="${bump ? "bump" : ""}">${esc(t("sg.level", { lv, max: n.maxLevel }))}</b>
        <span class="nst-sg-bar"><i style="width:${((lv / n.maxLevel) * 100).toFixed(1)}%"></i></span></div>
      ${effect}`;
    if (st === "locked") {
      const need = n.requires.filter((id) => meta.sigilLevel(id) <= 0).map((id) => SIGILS[id]);
      const names = need.map((m) => (m ? nodeName(m) : "")).filter(Boolean).join(", ");
      html += `<p class="nst-sg-req">${ICON.lock}<span>${esc(t("sg.requires", { names }))}</span></p>`;
    }
    if (st !== "max") {
      html += `<div class="nst-sg-cost"><span>${esc(t("sg.nextCost"))}</span>${costHtml("shard", cost, meta.data.shard < cost)}</div>`;
    }
    const peers = BRANCH_NODES[n.branch];
    let bLv = 0;
    let bMax = 0;
    const bSheet: StatSheet = {};
    for (const m of peers) {
      const l = meta.sigilLevel(m.id);
      bLv += l;
      bMax += m.maxLevel;
      if (l > 0) bSheet[m.stat] = (bSheet[m.stat] ?? 0) + l * m.perLevel;
    }
    let tLv = 0;
    for (const m of SIGIL_NODES) tLv += meta.sigilLevel(m.id);
    const bFx = nonZeroStats(bSheet);
    html += `<div class="nst-sg-sec">${esc(t("sg.branchSum", { name: branchName(n), n: bLv, m: bMax }))}</div>
      <span class="nst-sg-bar nst-sg-bbar"><i style="width:${((bLv / Math.max(1, bMax)) * 100).toFixed(1)}%"></i></span>
      ${bFx.length > 0 ? `<dl class="nst-sg-sum">${bFx.map(([k, v]) => `<div><dt>${esc(statName(k))}</dt><dd>${statValue(k, v)}</dd></div>`).join("")}</dl>` : `<p class="nst-sg-none">${esc(t("sg.totalNone"))}</p>`}
      <div class="nst-sg-tree">${esc(t("sg.treeSum", { n: tLv, m: TOTAL_MAX }))}</div>`;
    setHtml(this.sideBody, html);

    setHtml(
      this.bEngrave,
      st === "max" ? `<span>${esc(t("sg.max"))}</span>` : `<span>${esc(t("sg.engrave"))}</span>${costHtml("shard", cost, meta.data.shard < cost)}`,
    );
    this.bEngrave.classList.toggle("dim", st === "max" || !canEngrave(meta, n));
  }
}

export const createSigilScreen: CampScreenFactory = (deps) => new SigilScreen(deps);
