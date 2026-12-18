import { registerStrings, t } from "../i18n";
import { skillImg } from "../icons";
import { DOCK_POSITIONS, HUD_LEVEL_MAX, hudLayout, onHudLayout, resetHudLayout, setHudLevel, stickGeom, swapHudSlots, touchDockGeom } from "../hudLayout";
import type { DockPos, HudLevelKey } from "../hudLayout";
import { escapeHtml } from "../runText";

registerStrings("vi", {
  "set.hl.title": "Bố cục nút cảm ứng",
  "set.hl.note": "Áp dụng khi chơi bằng màn hình cảm ứng.",
  "set.hl.stick": "Cần di chuyển",
  "set.hl.btn": "Nút bấm",
  "set.hl.x": "Ngang",
  "set.hl.y": "Dọc",
  "set.hl.k": "Tỉ lệ",
  "set.hl.hint": "*Kéo nút thả lên nút khác để đổi chỗ, thả vào chỗ trống để dời cả cụm",
  "set.hl.picked": "Chọn nút thứ hai để đổi chỗ",
  "set.hl.reset": "Mặc định",
  "set.hl.open": "Mở bố cục nút",
  "set.hl.close": "Thu gọn bố cục nút",
  "set.runKeys": "Trong trận",
  "set.campKeys": "Phím tắt ở trại",
});

registerStrings("en", {
  "set.hl.title": "Touch button layout",
  "set.hl.note": "Used when playing on a touch screen.",
  "set.hl.stick": "Joystick",
  "set.hl.btn": "Buttons",
  "set.hl.x": "Horizontal",
  "set.hl.y": "Vertical",
  "set.hl.k": "Ratio",
  "set.hl.hint": "*Drag a button onto another to swap, or into empty space to move the cluster",
  "set.hl.picked": "Pick a second button to swap",
  "set.hl.reset": "Default",
  "set.hl.open": "Show button layout",
  "set.hl.close": "Hide button layout",
  "set.runKeys": "In battle",
  "set.campKeys": "Camp shortcuts",
});

const VW = 800;
const VH = 370;
const SCALE_MIN = 0.8;
const SCALE_STEP = 0.06;
const OPEN_KEY = "nst.hlOpen";
const CHEVRON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function readOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

function saveOpen(on: boolean): void {
  try {
    localStorage.setItem(OPEN_KEY, on ? "1" : "0");
  } catch {
  }
}

export function scaleToLevel(scale: number): number {
  return Math.max(0, Math.min(HUD_LEVEL_MAX, Math.round((scale - SCALE_MIN) / SCALE_STEP)));
}

export function levelToScale(level: number): number {
  return Math.round((SCALE_MIN + level * SCALE_STEP) / 0.05) * 0.05;
}

type Cell = HudLevelKey | "scale";
const ROWS: readonly (readonly [string, Cell, Cell])[] = [
  ["set.hl.x", "stickX", "btnX"],
  ["set.hl.y", "stickY", "btnY"],
  ["set.hl.k", "stickSize", "scale"],
];

export interface HudLayoutEditor {
  readonly root: HTMLElement;
  sync(): void;
  relang(): void;
  dispose(): void;
}

export function createHudLayoutEditor(opts: { getScale(): number; setScale(v: number): void }): HudLayoutEditor {
  const root = document.createElement("div");
  root.className = "nst-hl";
  const cell = (k: Cell): string =>
    `<div class="nst-hl-cell"><input type="range" min="0" max="${HUD_LEVEL_MAX}" step="1" data-hl="${k}"><b data-hlv="${k}"></b></div>`;
  root.innerHTML = `<div class="nst-hl-head"><button type="button" class="nst-hl-toggle" aria-controls="nst-hl-body"><span class="nst-set-label" data-ht="set.hl.title"></span><i class="nst-hl-chev">${CHEVRON}</i></button>
      <button type="button" class="nst-camp-btn ghost small nst-hl-reset" data-ht="set.hl.reset"></button></div>
    <div class="nst-hl-body" id="nst-hl-body">
    <div class="nst-set-note" data-ht="set.hl.note"></div>
    <div class="nst-hl-grid">
      <span></span><b data-ht="set.hl.stick"></b><b data-ht="set.hl.btn"></b>
      ${ROWS.map(([label, a, b]) => `<span data-ht="${label}"></span>${cell(a)}${cell(b)}`).join("")}
    </div>
    <div class="nst-hl-stage"><span class="nst-hl-hint"></span><i class="nst-hl-stick"><i></i></i>${DOCK_POSITIONS.map(
      (p) => `<button type="button" class="nst-hl-btn" data-pos="${p}"></button>`,
    ).join("")}</div></div>`;
  const toggle = root.querySelector(".nst-hl-toggle") as HTMLButtonElement;
  let open = readOpen();
  const applyOpen = (): void => {
    root.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.title = t(open ? "set.hl.close" : "set.hl.open");
  };
  const stage = root.querySelector(".nst-hl-stage") as HTMLElement;
  const hint = root.querySelector(".nst-hl-hint") as HTMLElement;
  const stick = root.querySelector(".nst-hl-stick") as HTMLElement;
  let picked: DockPos | null = null;
  let lastSlots = "";
  let suppressClick = false;
  let drag: { el: HTMLElement; id: number; x0: number; y0: number; moved: boolean; pos: DockPos | null; target: DockPos | null } | null = null;

  const toVirtual = (dx: number): number => (dx * VW) / Math.max(1, stage.clientWidth);

  function dropTarget(e: PointerEvent, from: DockPos): DockPos | null {
    let best: DockPos | null = null;
    let bestD = Infinity;
    for (const b of stage.querySelectorAll<HTMLElement>(".nst-hl-btn")) {
      const p = b.dataset.pos as DockPos;
      if (p === from) continue;
      const r = b.getBoundingClientRect();
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      if (d <= r.width * 0.62 && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function endDrag(e: PointerEvent, commitIt: boolean): void {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    drag = null;
    d.el.classList.remove("drag");
    d.el.style.removeProperty("translate");
    stage.querySelectorAll(".nst-hl-btn.drop").forEach((b) => b.classList.remove("drop"));
    stage.classList.remove("dragging");
    if (!d.moved) return;
    suppressClick = true;
    window.setTimeout(() => (suppressClick = false), 0);
    if (!commitIt) return;
    const dx = toVirtual(e.clientX - d.x0);
    const dy = toVirtual(e.clientY - d.y0);
    const l = hudLayout();
    picked = null;
    if (d.pos === null) {
      const s = stickGeom(VW, VH, l);
      const x = s.x + dx;
      const y = s.y + dy;
      setHudLevel("stickX", (x - 18 - s.r * 1.3) / ((VW / 2) * 0.06));
      setHudLevel("stickY", (VH - y - 14 - s.r * 1.3) / (VH * 0.045));
    } else if (d.target) swapHudSlots(d.pos, d.target);
    else {
      setHudLevel("btnX", l.btnX - dx / (VW * 0.022));
      setHudLevel("btnY", l.btnY - dy / (VH * 0.028));
    }
    sync();
  }

  stage.addEventListener("pointerdown", (e) => {
    if (drag || e.button > 0) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>(".nst-hl-btn, .nst-hl-stick");
    if (!el) return;
    e.preventDefault();
    drag = { el, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, pos: el.classList.contains("nst-hl-btn") ? (el.dataset.pos as DockPos) : null, target: null };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
    }
  });
  stage.addEventListener("pointermove", (e) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      d.el.classList.add("drag");
      stage.classList.add("dragging");
    }
    d.el.style.translate = `${Math.round(dx)}px ${Math.round(dy)}px`;
    if (d.pos) {
      const tgt = dropTarget(e, d.pos);
      if (tgt !== d.target) {
        d.target = tgt;
        stage.querySelectorAll<HTMLElement>(".nst-hl-btn").forEach((b) => b.classList.toggle("drop", b.dataset.pos === tgt));
      }
    }
  });
  stage.addEventListener("pointerup", (e) => endDrag(e, true));
  stage.addEventListener("pointercancel", (e) => endDrag(e, false));

  const valueOf = (k: Cell): number => (k === "scale" ? scaleToLevel(opts.getScale()) : hudLayout()[k]);

  function drawPreview(): void {
    const l = hudLayout();
    const g = touchDockGeom(VW, VH, l, opts.getScale());
    const pct = (v: number, of: number): string => `${((v / of) * 100).toFixed(2)}%`;
    const slots = DOCK_POSITIONS.map((p) => l.slots[p]).join(",");
    for (const p of DOCK_POSITIONS) {
      const b = stage.querySelector<HTMLElement>(`[data-pos="${p}"]`)!;
      const q = g.pos[p];
      b.style.left = pct(q.cx - q.d / 2, VW);
      b.style.top = pct(q.cy - q.d / 2, VH);
      b.style.width = pct(q.d, VW);
      if (slots !== lastSlots) {
        b.innerHTML = skillImg(l.slots[p], "nst-skill-img");
        b.dataset.slot = l.slots[p];
        b.setAttribute("aria-label", t(`skill.${l.slots[p]}`));
      }
      b.classList.toggle("on", picked === p);
    }
    lastSlots = slots;
    const s = stickGeom(VW, VH, l);
    stick.style.left = pct(s.x - s.r * 1.08, VW);
    stick.style.top = pct(s.y - s.r * 1.08, VH);
    stick.style.width = pct(s.r * 2.16, VW);
    setHint();
  }

  function setHint(): void {
    const s = t(picked ? "set.hl.picked" : "set.hl.hint");
    if (hint.textContent !== s) hint.textContent = s;
  }

  function sync(): void {
    root.querySelectorAll<HTMLInputElement>("input[data-hl]").forEach((input) => {
      const k = input.dataset.hl as Cell;
      const v = valueOf(k);
      if (document.activeElement !== input && input.value !== String(v)) input.value = String(v);
      input.style.setProperty("--fill", `${(v / HUD_LEVEL_MAX) * 100}%`);
      const out = root.querySelector<HTMLElement>(`[data-hlv="${k}"]`);
      if (out && out.textContent !== String(v)) out.textContent = String(v);
    });
    drawPreview();
  }

  function relang(): void {
    root.querySelectorAll<HTMLElement>("[data-ht]").forEach((el) => {
      const s = t(el.dataset.ht!);
      if (el.textContent !== s) el.textContent = s;
    });
    lastSlots = "";
    applyOpen();
    sync();
  }

  root.addEventListener("input", (e) => {
    const input = (e.target as HTMLElement).closest<HTMLInputElement>("input[data-hl]");
    if (!input) return;
    const k = input.dataset.hl as Cell;
    const v = Number(input.value);
    if (k === "scale") opts.setScale(levelToScale(v));
    else setHudLevel(k, v);
    sync();
  });
  root.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    if (el.closest(".nst-hl-toggle")) {
      open = !open;
      saveOpen(open);
      picked = null;
      applyOpen();
      if (open) {
        sync();
        requestAnimationFrame(() => root.scrollIntoView({ block: "nearest", behavior: "smooth" }));
      }
      return;
    }
    if (el.closest(".nst-hl-reset")) {
      picked = null;
      resetHudLayout();
      opts.setScale(1);
      sync();
      return;
    }
    const b = el.closest<HTMLElement>(".nst-hl-btn");
    if (!b) return;
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const p = b.dataset.pos as DockPos;
    if (picked === null) picked = p;
    else {
      const a = picked;
      picked = null;
      swapHudSlots(a, p);
    }
    drawPreview();
  });
  const offLayout = onHudLayout(() => sync());

  relang();
  return {
    root,
    sync,
    relang,
    dispose(): void {
      offLayout();
      root.remove();
    },
  };
}

export function campKeysHtml(rows: readonly (readonly [string, string])[]): string {
  return rows.map(([k, label]) => `<div><kbd>${escapeHtml(k)}</kbd> ${escapeHtml(t(label))}</div>`).join("");
}
