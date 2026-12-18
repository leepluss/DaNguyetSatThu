import type { Rarity } from "./equipment";

export interface StarMilestone {
  stars: number;
  gold: number;
  crystal: number;
  shard: number;
  item?: Rarity;
}

export type ChapterTheme = "forest" | "crystal" | "sunken";

export interface ChapterDef {
  id: number;
  name: string;
  blurb: string;
  stages: string[];
  theme: ChapterTheme;
  milestones: StarMilestone[];
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1,
    name: "Rừng Rễ Đen",
    blurb: "Tầng một của Vực. Rễ cây ăn xuyên đá, nấm sáng soi lối cho kẻ đi săn lẫn con mồi.",
    stages: ["1-1", "1-2", "1-3"],
    theme: "forest",
    milestones: [
      { stars: 3, gold: 300, crystal: 20, shard: 10, item: "fine" },
      { stars: 6, gold: 600, crystal: 40, shard: 20, item: "rare" },
      { stars: 9, gold: 1200, crystal: 80, shard: 40, item: "epic" },
    ],
  },
  {
    id: 2,
    name: "Hang Tinh Thể",
    blurb: "Tầng hai của Vực. Đá xanh ngọc mọc thành rừng, mỗi mặt tinh thể soi lại một gương mặt đã quên.",
    stages: ["2-1", "2-2", "2-3"],
    theme: "crystal",
    milestones: [
      { stars: 3, gold: 700, crystal: 30, shard: 20, item: "rare" },
      { stars: 6, gold: 1400, crystal: 60, shard: 35, item: "epic" },
      { stars: 9, gold: 2600, crystal: 120, shard: 60, item: "epic" },
    ],
  },
  {
    id: 3,
    name: "Thành Chìm",
    blurb: "Tầng ba của Vực. Một tòa thành ngập nước đen, chuông vẫn điểm canh dù không còn ai gác.",
    stages: ["3-1", "3-2", "3-3"],
    theme: "sunken",
    milestones: [
      { stars: 3, gold: 1500, crystal: 40, shard: 30, item: "epic" },
      { stars: 6, gold: 3000, crystal: 80, shard: 50, item: "epic" },
      { stars: 9, gold: 5500, crystal: 160, shard: 90, item: "legend" },
    ],
  },
];

export function chapterOfStage(stageId: string): ChapterDef | undefined {
  return CHAPTERS.find((c) => c.stages.includes(stageId));
}

export function getChapter(id: number): ChapterDef | undefined {
  return CHAPTERS.find((c) => c.id === id);
}

export const ECONOMY = {
  goldPerKill: 1,
  goldPerRoom: 25,
  goldVictory: 300,
  tierBonus: 0.35,
  shardPerElite: 4,
  shardVictory: 10,
  shardPerNewStar: 6,
  crystalPerNewStar: 10,
  crystalVictory: 6,
  crystalPerElite: 1,
  itemsOnVictory: 2,
  itemRoomsOnDefeat: 5,
  firstClearRarity: ["fine", "rare", "rare", "rare", "epic", "epic", "epic", "epic", "legend"] as Rarity[],
  startGold: 200,
  startShard: 6,
};
