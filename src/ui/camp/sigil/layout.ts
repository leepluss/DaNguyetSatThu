import { SIGIL_NODES } from "../../../data/sigils";

const UNITS: Readonly<Record<string, readonly [number, number]>> = {
  core: [0, 0],
  atk1: [0, -1.08],
  atk2: [-0.98, -1.64],
  atk3: [0.98, -1.64],
  atk4: [0, -2.18],
  def1: [1.26, -0.4],
  def2: [2.44, -0.88],
  def3: [3.66, -0.5],
  spc1: [-1.26, -0.4],
  spc2: [-2.44, -0.88],
  spc3: [-3.66, -0.5],
  vit1: [1.1, 0.84],
  vit2: [2.3, 1.28],
  vit3: [3.52, 0.96],
  rec1: [-1.1, 0.84],
  rec2: [-2.3, 1.28],
  rec3: [-3.52, 0.96],
};

const NODE_UNITS = 0.66;
const CORE_SCALE = 1.32;
const LABEL_UNITS = 0.24;
const MIN_NODE = 34;
const MAX_NODE = 58;
const PAD = 12;

export interface NodePos {
  x: number;
  y: number;
}

export interface BoardLayout {
  pos: Record<string, NodePos>;
  node: number;
  core: number;
  unit: number;
}

function unitsOf(id: string): readonly [number, number] {
  const u = UNITS[id];
  if (u) return u;
  const n = SIGIL_NODES.find((m) => m.id === id);
  return n ? [(n.x - 50) / 14, (n.y - 50) / 20] : [0, 0];
}

function bounds(): { minX: number; maxX: number; minY: number; maxY: number } {
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  for (const n of SIGIL_NODES) {
    const [x, y] = unitsOf(n.id);
    const r = (n.id === "core" ? NODE_UNITS * CORE_SCALE : NODE_UNITS) / 2;
    minX = Math.min(minX, x - r);
    maxX = Math.max(maxX, x + r);
    minY = Math.min(minY, y - r);
    maxY = Math.max(maxY, y + r + LABEL_UNITS);
  }
  return { minX, maxX, minY, maxY };
}

const BOUNDS = bounds();

export function computeLayout(w: number, h: number): BoardLayout {
  const bw = BOUNDS.maxX - BOUNDS.minX;
  const bh = BOUNDS.maxY - BOUNDS.minY;
  const aw = Math.max(1, w - PAD * 2);
  const ah = Math.max(1, h - PAD * 2);
  let unit = Math.min(aw / bw, ah / bh);
  const node = Math.max(MIN_NODE, Math.min(MAX_NODE, unit * NODE_UNITS));
  if (unit * NODE_UNITS > MAX_NODE) unit = Math.min(unit, (MAX_NODE / NODE_UNITS) * 1.35);
  const ox = w / 2 - ((BOUNDS.minX + BOUNDS.maxX) / 2) * unit;
  const oy = h / 2 - ((BOUNDS.minY + BOUNDS.maxY) / 2) * unit;
  const pos: Record<string, NodePos> = {};
  for (const n of SIGIL_NODES) {
    const [x, y] = unitsOf(n.id);
    pos[n.id] = { x: ox + x * unit, y: oy + y * unit };
  }
  return { pos, node, core: Math.min(MAX_NODE * 1.2, node * CORE_SCALE), unit };
}
