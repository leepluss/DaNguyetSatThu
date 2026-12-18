import type { StatKey } from "./metaStats";

export type SigilBranch = "core" | "attack" | "defense" | "vitality" | "recovery" | "special";

export const BRANCH_INFO: Record<SigilBranch, { name: string; color: string }> = {
  core: { name: "Ấn Gốc", color: "#e0384a" },
  attack: { name: "Công", color: "#e08a3a" },
  defense: { name: "Thủ", color: "#52a6ea" },
  vitality: { name: "Máu", color: "#6dbb73" },
  recovery: { name: "Hồi phục", color: "#5fd1c0" },
  special: { name: "Đặc biệt", color: "#b77be6" },
};

export interface SigilNode {
  id: string;
  branch: SigilBranch;
  name: string;
  x: number;
  y: number;
  maxLevel: number;
  stat: StatKey;
  perLevel: number;
  costBase: number;
  costStep: number;
  requires: string[];
}

function node(
  id: string,
  branch: SigilBranch,
  name: string,
  x: number,
  y: number,
  stat: StatKey,
  perLevel: number,
  maxLevel: number,
  costBase: number,
  costStep: number,
  requires: string[],
): SigilNode {
  return { id, branch, name, x, y, maxLevel, stat, perLevel, costBase, costStep, requires };
}

export const SIGIL_NODES: SigilNode[] = [
  node("core", "core", "Huyết Nguyệt Ấn", 50, 50, "dmgPct", 1, 5, 3, 2, []),

  node("atk1", "attack", "Liềm Bén", 50, 32, "dmgPct", 1.5, 8, 4, 2, ["core"]),
  node("atk2", "attack", "Nhãn Sát", 38, 17, "critPct", 1, 8, 6, 3, ["atk1"]),
  node("atk3", "attack", "Đoạn Hồn", 62, 17, "critDmgPct", 4, 8, 6, 3, ["atk1"]),
  node("atk4", "attack", "Trăng Khát", 50, 5, "dmgPct", 2.5, 6, 12, 5, ["atk2", "atk3"]),

  node("def1", "defense", "Da Sắt", 67, 42, "drPct", 1, 8, 4, 2, ["core"]),
  node("def2", "defense", "Bóng Lẩn", 82, 33, "movePct", 0.8, 6, 6, 3, ["def1"]),
  node("def3", "defense", "Tường Rễ", 93, 46, "drPct", 1.5, 6, 12, 5, ["def2"]),

  node("vit1", "vitality", "Huyết Mạch", 62, 66, "hp", 5, 8, 4, 2, ["core"]),
  node("vit2", "vitality", "Tim Sói", 76, 78, "hp", 8, 8, 6, 3, ["vit1"]),
  node("vit3", "vitality", "Thân Bất Hoại", 90, 88, "hp", 12, 6, 12, 5, ["vit2"]),

  node("rec1", "recovery", "Hơi Thở Đêm", 38, 66, "roomHealPct", 0.6, 8, 4, 2, ["core"]),
  node("rec2", "recovery", "Uống Máu", 24, 78, "killHeal", 0.15, 8, 6, 3, ["rec1"]),
  node("rec3", "recovery", "Trăng Lành", 10, 88, "roomHealPct", 1, 6, 12, 5, ["rec2"]),

  node("spc1", "special", "Ấn Thức Tỉnh", 33, 42, "gaugePct", 3, 8, 4, 2, ["core"]),
  node("spc2", "special", "Mắt Con Buôn", 18, 33, "goldPct", 4, 8, 6, 3, ["spc1"]),
  node("spc3", "special", "Nguyệt Thực Sâu", 7, 46, "gaugePct", 5, 6, 12, 5, ["spc2"]),
];

export const SIGILS: Record<string, SigilNode> = Object.fromEntries(SIGIL_NODES.map((n) => [n.id, n]));

export function sigilLevelCost(n: SigilNode, level: number): number {
  return n.costBase + (level - 1) * n.costStep;
}
