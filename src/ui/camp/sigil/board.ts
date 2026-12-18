import { BRANCH_INFO, SIGIL_NODES, SIGILS, type SigilNode } from "../../../data/sigils";
import type { MetaApi } from "../../../meta/types";
import { t, tData } from "../../i18n";
import { glyphArtHtml } from "../art";
import { setClass, setText } from "../equipment/kit";
import { playUi } from "../../../audio/index";
import { fxUnlock, fxUpgrade } from "../../juice";
import { BRANCH_GLYPH } from "./glyphs";
import { computeLayout, type BoardLayout } from "./layout";

const SVG_NS = "http://www.w3.org/2000/svg";

interface NodeView {
  node: SigilNode;
  btn: HTMLButtonElement;
  disc: HTMLElement;
  burst: HTMLElement;
  arc: SVGCircleElement;
  lv: HTMLElement;
  dash: string;
  lastLv: number;
  lastState: NodeState | "";
}

interface EdgeView {
  from: string;
  to: string;
  line: SVGLineElement;
  flow: SVGLineElement;
}

function reducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type NodeState = "locked" | "open" | "has" | "max";

export function nodeState(meta: MetaApi, n: SigilNode): NodeState {
  const lv = meta.sigilLevel(n.id);
  if (lv >= n.maxLevel) return "max";
  if (lv > 0) return "has";
  return meta.sigilUnlocked(n.id) ? "open" : "locked";
}

export function canEngrave(meta: MetaApi, n: SigilNode): boolean {
  const cost = meta.sigilCost(n.id);
  return cost > 0 && meta.sigilUnlocked(n.id) && meta.data.shard >= cost;
}

export interface BoxRect {
  l: number;
  t: number;
  r: number;
  b: number;
}

export class SigilBoard {
  readonly el: HTMLElement;
  onLayout: (() => void) | null = null;
  private rects: BoxRect[] = [];
  private readonly field: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly seal: HTMLElement;
  private readonly nodes: NodeView[] = [];
  private readonly edges: EdgeView[] = [];
  private readonly ro: ResizeObserver | null = null;
  private lastW = -1;
  private lastH = -1;

  readonly hint: HTMLElement;
  private readonly legend: HTMLElement;
  private legendKey = "";

  constructor(parent: HTMLElement, onPick: (id: string) => void) {
    const el = document.createElement("div");
    el.className = "nst-sg-board";
    const hint = document.createElement("p");
    hint.className = "nst-sg-bhint";
    this.hint = hint;
    const field = document.createElement("div");
    field.className = "nst-sg-field";
    const seal = document.createElement("div");
    seal.className = "nst-sg-seal";
    seal.setAttribute("aria-hidden", "true");
    field.appendChild(seal);
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "nst-sg-lines");
    svg.setAttribute("aria-hidden", "true");
    field.appendChild(svg);

    for (const n of SIGIL_NODES) {
      for (const req of n.requires) {
        const r = SIGILS[req];
        if (!r) continue;
        const mk = (): SVGLineElement => {
          const line = document.createElementNS(SVG_NS, "line");
          line.style.setProperty("--bc", BRANCH_INFO[n.branch].color);
          svg.appendChild(line);
          return line;
        };
        const line = mk();
        const flow = mk();
        this.edges.push({ from: req, to: n.id, line, flow });
      }
    }

    for (const n of SIGIL_NODES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.id = n.id;
      btn.style.setProperty("--bc", BRANCH_INFO[n.branch].color);
      btn.innerHTML = `<span class="nst-sg-disc"><svg class="nst-sg-ring" viewBox="0 0 48 48" aria-hidden="true">
          <circle class="trk" cx="24" cy="24" r="21.5"/>
          <circle class="arc" cx="24" cy="24" r="21.5" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 24 24)"/>
        </svg><span class="nst-sg-glyph">${glyphArtHtml(n.id)}${BRANCH_GLYPH[n.branch]}</span></span><span class="nst-sg-burst"></span><b class="nst-sg-lv"></b>`;
      field.appendChild(btn);
      this.nodes.push({
        node: n,
        btn,
        disc: btn.querySelector(".nst-sg-disc") as HTMLElement,
        burst: btn.querySelector(".nst-sg-burst") as HTMLElement,
        arc: btn.querySelector(".arc") as SVGCircleElement,
        lv: btn.querySelector(".nst-sg-lv") as HTMLElement,
        dash: "0 100",
        lastLv: -1,
        lastState: "",
      });
    }

    field.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("button[data-id]");
      if (b?.dataset.id) onPick(b.dataset.id);
    });
    const legend = document.createElement("div");
    legend.className = "nst-sg-legend";
    legend.setAttribute("aria-hidden", "true");
    this.legend = legend;
    el.append(field, hint, legend);
    parent.appendChild(el);
    this.el = el;
    this.field = field;
    this.svg = svg;
    this.seal = seal;
    if (typeof ResizeObserver === "function") {
      this.ro = new ResizeObserver(() => this.relayout());
      this.ro.observe(field);
    } else {
      window.addEventListener("resize", () => this.relayout());
    }
  }

  relayout(): void {
    const w = this.field.clientWidth;
    const h = this.field.clientHeight;
    if (w <= 0 || h <= 0 || (w === this.lastW && h === this.lastH)) return;
    this.lastW = w;
    this.lastH = h;
    const lay = computeLayout(w, h);
    this.field.style.setProperty("--nd", `${lay.node.toFixed(1)}px`);
    this.field.style.setProperty("--nc", `${lay.core.toFixed(1)}px`);
    this.svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    for (const v of this.nodes) {
      const p = lay.pos[v.node.id];
      if (!p) continue;
      v.btn.style.left = `${p.x.toFixed(1)}px`;
      v.btn.style.top = `${p.y.toFixed(1)}px`;
    }
    for (const e of this.edges) this.placeEdge(e, lay);
    const fx = this.field.offsetLeft;
    const fy = this.field.offsetTop;
    this.rects = [];
    for (const v of this.nodes) {
      const p = lay.pos[v.node.id];
      if (!p) continue;
      const half = Math.max(22, (v.node.id === "core" ? lay.core : lay.node) / 2 + 4) + 8;
      this.rects.push({ l: fx + p.x - half, t: fy + p.y - half, r: fx + p.x + half, b: fy + p.y + half + 18 });
    }
    const c = lay.pos.core;
    if (c) {
      const size = lay.unit * 2.75;
      this.seal.style.left = `${c.x.toFixed(1)}px`;
      this.seal.style.top = `${c.y.toFixed(1)}px`;
      this.seal.style.width = this.seal.style.height = `${size.toFixed(1)}px`;
    }
    this.onLayout?.();
  }

  obstacles(): BoxRect[] {
    const out = this.rects.slice();
    const lg = this.legend;
    if (lg.offsetWidth > 0) out.push({ l: lg.offsetLeft, t: lg.offsetTop, r: lg.offsetLeft + lg.offsetWidth, b: lg.offsetTop + lg.offsetHeight });
    const h = this.hint;
    if (h.offsetWidth > 0) {
      const l = h.offsetLeft - h.offsetWidth / 2;
      out.push({ l, t: h.offsetTop, r: l + h.offsetWidth, b: h.offsetTop + h.offsetHeight });
    }
    return out;
  }

  private placeEdge(e: EdgeView, lay: BoardLayout): void {
    const a = lay.pos[e.from];
    const b = lay.pos[e.to];
    if (!a || !b) return;
    for (const line of [e.line, e.flow]) {
      line.setAttribute("x1", a.x.toFixed(1));
      line.setAttribute("y1", a.y.toFixed(1));
      line.setAttribute("x2", b.x.toFixed(1));
      line.setAttribute("y2", b.y.toFixed(1));
    }
  }

  dispose(): void {
    this.ro?.disconnect();
  }

  update(meta: MetaApi, selected: string | null): void {
    setText(this.hint, t("sg.hint"));
    const lg = t("sg.lg.title");
    if (lg !== this.legendKey) {
      this.legendKey = lg;
      this.legend.innerHTML =
        `<b>${lg}</b>` +
        (["locked", "has", "can", "max"] as const).map((k) => `<span class="nst-sg-lg"><i class="nst-sg-lg-i ${k}"></i>${t(`sg.lg.${k}`)}</span>`).join("");
    }
    this.el.classList.toggle("picked", selected !== null);
    this.relayout();
    let sound = true;
    for (const v of this.nodes) {
      const n = v.node;
      const st = nodeState(meta, n);
      const lv = meta.sigilLevel(n.id);
      const can = st !== "max" && canEngrave(meta, n);
      setClass(
        v.btn,
        `nst-sg-node b-${n.branch} ${st}${n.id === "core" ? " core" : ""}${can ? " can" : ""}${n.id === selected ? " sel" : ""}`,
      );
      setText(v.lv, st === "locked" ? "" : `${lv}/${n.maxLevel}`);
      const dash = `${((lv / n.maxLevel) * 100).toFixed(1)} 100`;
      if (dash !== v.dash) {
        v.dash = dash;
        v.arc.setAttribute("stroke-dasharray", dash);
      }
      const label = `${tData("sigil", n.id, "name", n.name)} ${lv}/${n.maxLevel}`;
      if (v.btn.getAttribute("aria-label") !== label) v.btn.setAttribute("aria-label", label);
      if (v.lastLv >= 0) {
        if (lv > v.lastLv) {
          this.pop(v, st === "max", sound);
          sound = false;
        }
        else if (v.lastState === "locked" && st !== "locked") this.unlock(v);
      }
      v.lastLv = lv;
      v.lastState = st;
    }
    for (const e of this.edges) {
      const to = SIGILS[e.to];
      if (!to) continue;
      const st = nodeState(meta, to);
      const cls = st === "locked" ? "locked" : st === "open" ? "open" : "lit";
      if (e.line.getAttribute("class") !== cls) {
        e.line.setAttribute("class", cls);
        e.flow.setAttribute("class", `flow ${cls}`);
      }
    }
  }

  private pop(v: NodeView, max: boolean, sound: boolean): void {
    if (sound) playUi(max ? "upgradeMax" : "upgrade", max ? 0.9 : 0.7);
    fxUpgrade(v.disc, BRANCH_INFO[v.node.branch].color, max ? "max" : "tick", false);
    if (reducedMotion() || typeof v.disc.animate !== "function") return;
    v.disc.animate(
      [
        { transform: "scale(1.3)", filter: "brightness(1.9)" },
        { transform: "scale(1)", filter: "brightness(1)" },
      ],
      { duration: max ? 520 : 380, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
    );
    v.burst.animate(
      [
        { transform: "scale(0.75)", opacity: 1 },
        { transform: `scale(${max ? 2.7 : 1.9})`, opacity: 0 },
      ],
      { duration: max ? 760 : 480, easing: "ease-out" },
    );
  }

  private unlock(v: NodeView): void {
    fxUnlock(v.disc, BRANCH_INFO[v.node.branch].color);
    if (reducedMotion() || typeof v.disc.animate !== "function") return;
    v.disc.animate(
      [
        { transform: "scale(0.7)", opacity: 0.3 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 420, delay: 120, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "backwards" },
    );
  }
}
