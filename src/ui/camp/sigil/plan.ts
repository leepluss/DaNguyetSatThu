import { CHAPTERS, ECONOMY } from "../../../data/chapters";
import { DEPTH_MAX, DEPTH_TUNING } from "../../../data/depth";
import { SIGIL_NODES, SIGILS, sigilLevelCost, type SigilNode } from "../../../data/sigils";
import { STAGES } from "../../../data/stages";
import type { MetaApi } from "../../../meta/types";

export interface PlanStep {
  id: string;
  level: number;
  cost: number;
}

export type Levels = Readonly<Record<string, number>>;

export function levelsOf(meta: MetaApi): Record<string, number> {
  const out: Record<string, number> = {};
  for (const n of SIGIL_NODES) out[n.id] = meta.sigilLevel(n.id);
  return out;
}

function unlocked(lv: Levels, n: SigilNode): boolean {
  return n.requires.every((r) => (lv[r] ?? 0) >= 1);
}

export function engravePlan(levels: Levels, budget: number, limit = Infinity): PlanStep[] {
  const lv: Record<string, number> = { ...levels };
  const steps: PlanStep[] = [];
  let left = budget;
  while (steps.length < limit) {
    let best: SigilNode | null = null;
    let bestCost = Infinity;
    for (const n of SIGIL_NODES) {
      const cur = lv[n.id] ?? 0;
      if (cur >= n.maxLevel || !unlocked(lv, n)) continue;
      const c = sigilLevelCost(n, cur + 1);
      if (c < bestCost) {
        best = n;
        bestCost = c;
      }
    }
    if (!best || bestCost > left) break;
    const next = (lv[best.id] ?? 0) + 1;
    lv[best.id] = next;
    left -= bestCost;
    steps.push({ id: best.id, level: next, cost: bestCost });
  }
  return steps;
}

export function shardSpent(levels: Levels): number {
  let sum = 0;
  for (const n of SIGIL_NODES) for (let l = 1; l <= Math.min(levels[n.id] ?? 0, n.maxLevel); l++) sum += sigilLevelCost(n, l);
  return sum;
}

export function shardToFinish(levels: Levels): number {
  let sum = 0;
  for (const n of SIGIL_NODES) for (let l = (levels[n.id] ?? 0) + 1; l <= n.maxLevel; l++) sum += sigilLevelCost(n, l);
  return sum;
}

export const CAPSTONES: readonly SigilNode[] = SIGIL_NODES.filter(
  (n) => n.id !== "core" && !SIGIL_NODES.some((m) => m.requires.includes(n.id)),
);

export function blockers(levels: Levels, n: SigilNode): SigilNode[] {
  const out: SigilNode[] = [];
  const seen = new Set<string>();
  const walk = (id: string): void => {
    const m = SIGILS[id];
    if (!m || seen.has(id)) return;
    seen.add(id);
    for (const r of m.requires) walk(r);
    if (id !== n.id && (levels[id] ?? 0) < 1) out.push(m);
  };
  walk(n.id);
  return out;
}

export interface ShardSources {
  elite: number;
  victory: number;
  star: number;
  depthPer: number;
  milestones: number;
  starsLeft: number;
  depthLeft: number;
  depthOpen: boolean;
}

export function shardSources(meta: MetaApi): ShardSources {
  let milestones = 0;
  let starsLeft = 0;
  let depthLeft = 0;
  const open = meta.depthOpen();
  for (const ch of CHAPTERS) {
    const got = meta.chapterStars(ch.id);
    for (const ms of ch.milestones) if (got >= ms.stars && !meta.milestoneClaimed(ch.id, ms.stars)) milestones += ms.shard;
    for (const id of ch.stages) {
      const max = STAGES[id]?.stars.length ?? 0;
      const have = (meta.stageRecord(id)?.stars ?? []).filter(Boolean).length;
      starsLeft += Math.max(0, max - have);
      if (open) for (let d = meta.depthCleared(id) + 1; d <= DEPTH_MAX; d++) depthLeft += d * DEPTH_TUNING.firstClearShardPerLevel;
    }
  }
  return {
    elite: ECONOMY.shardPerElite,
    victory: ECONOMY.shardVictory,
    star: ECONOMY.shardPerNewStar,
    depthPer: DEPTH_TUNING.firstClearShardPerLevel,
    milestones,
    starsLeft,
    depthLeft,
    depthOpen: open,
  };
}
