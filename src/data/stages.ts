export type RoomKind = "normal" | "elite" | "boss";

export interface RoomSpec {
  kind: RoomKind;
  halfSize: number;
  waves: number;
  budget: number;
  pool: Record<string, number>;
  fixed?: { archetype: string; count: number }[];
}

export type StarCondition =
  | { kind: "clear" }
  | { kind: "time"; seconds: number }
  | { kind: "damageTaken"; max: number };

export interface TraitDef {
  id: string;
  name: string;
  desc: string;
  enemyHpMul: number;
  enemyDamageMul: number;
  enemySpeedMul: number;
  gaugeGainMul: number;
  hazard?: {
    kind: string;
    intervalSec: number;
    radius: number;
    delaySec: number;
    damage: number;
    knockback: number;
  };
}

export const TRAITS: Record<string, TraitDef> = {
  blackRoots: {
    id: "blackRoots",
    name: "Rễ Đen",
    desc: "Rễ cây trồi lên dưới chân theo chu kỳ. Thấy vòng báo thì rời chỗ.",
    enemyHpMul: 1,
    enemyDamageMul: 1,
    enemySpeedMul: 1,
    gaugeGainMul: 1,
    hazard: { kind: "root", intervalSec: 6, radius: 1.9, delaySec: 1, damage: 12, knockback: 5 },
  },
  hungryMoon: {
    id: "hungryMoon",
    name: "Trăng Đói",
    desc: "Quái nhanh hơn 12%. Thanh Huyết Nguyệt nạp nhanh hơn 30%.",
    enemyHpMul: 1,
    enemyDamageMul: 1,
    enemySpeedMul: 1.12,
    gaugeGainMul: 1.3,
  },
  thickBark: {
    id: "thickBark",
    name: "Vỏ Dày",
    desc: "Quái có thêm 20% máu.",
    enemyHpMul: 1.2,
    enemyDamageMul: 1,
    enemySpeedMul: 1,
    gaugeGainMul: 1,
  },
  crystalVeins: {
    id: "crystalVeins",
    name: "Mạch Tinh Thể",
    desc: "Gai tinh thể trồi lên dưới chân theo chu kỳ. Thấy vòng báo thì rời chỗ.",
    enemyHpMul: 1,
    enemyDamageMul: 1,
    enemySpeedMul: 1,
    gaugeGainMul: 1,
    hazard: { kind: "crystal", intervalSec: 5.5, radius: 1.9, delaySec: 1, damage: 16, knockback: 5 },
  },
  echo: {
    id: "echo",
    name: "Tiếng Vọng",
    desc: "Quái đánh đau hơn 10%. Thanh Huyết Nguyệt nạp nhanh hơn 20%.",
    enemyHpMul: 1,
    enemyDamageMul: 1.1,
    enemySpeedMul: 1,
    gaugeGainMul: 1.2,
  },
  risingTide: {
    id: "risingTide",
    name: "Triều Dâng",
    desc: "Cột nước đen dựng lên dưới chân theo chu kỳ, vòng báo rộng hơn rễ cây.",
    enemyHpMul: 1,
    enemyDamageMul: 1,
    enemySpeedMul: 1,
    gaugeGainMul: 1,
    hazard: { kind: "tide", intervalSec: 5, radius: 2.2, delaySec: 1.1, damage: 20, knockback: 6 },
  },
  heavyWater: {
    id: "heavyWater",
    name: "Nước Nặng",
    desc: "Quái có thêm 15% máu nhưng chậm hơn 5%.",
    enemyHpMul: 1.15,
    enemyDamageMul: 1,
    enemySpeedMul: 0.95,
    gaugeGainMul: 1,
  },
  training: {
    id: "training",
    name: "Huấn Luyện",
    desc: "Quái yếu và chậm hơn. Thanh Huyết Nguyệt nạp nhanh gấp ba. Khi có hướng dẫn mới, thời gian chậm lại để kịp đọc.",
    enemyHpMul: 1,
    enemyDamageMul: 1,
    enemySpeedMul: 0.85,
    gaugeGainMul: 3,
  },
  bloodFrenzy: {
    id: "bloodFrenzy",
    name: "Cuồng Huyết",
    desc: "Quái đánh đau hơn 15% nhưng ít hơn 10% máu.",
    enemyHpMul: 0.9,
    enemyDamageMul: 1.15,
    enemySpeedMul: 1,
    gaugeGainMul: 1,
  },
};

export interface StageConfig {
  id: string;
  name: string;
  chapter: number;
  rooms: RoomSpec[];
  traits: string[];
  stars: StarCondition[];
  baseHpMul: number;
  baseDamageMul: number;
  dropTier: number;
  hpGrowthPerRoom: number;
  damageGrowthPerRoom: number;
}

export const SPAWN_COST: Record<string, { cost: number; maxPerWave: number; packMin: number; packMax: number }> = {
  swarm: { cost: 1, maxPerWave: 22, packMin: 4, packMax: 7 },
  shooter: { cost: 2.5, maxPerWave: 6, packMin: 1, packMax: 2 },
  charger: { cost: 4, maxPerWave: 4, packMin: 1, packMax: 1 },
  spore: { cost: 2, maxPerWave: 5, packMin: 1, packMax: 3 },
  crawler: { cost: 1, maxPerWave: 24, packMin: 4, packMax: 8 },
  shardling: { cost: 3, maxPerWave: 5, packMin: 1, packMax: 2 },
  leaper: { cost: 3.5, maxPerWave: 3, packMin: 1, packMax: 2 },
  golem: { cost: 6, maxPerWave: 2, packMin: 1, packMax: 1 },
  geomancer: { cost: 3.5, maxPerWave: 3, packMin: 1, packMax: 1 },
  drowned: { cost: 1, maxPerWave: 20, packMin: 3, packMax: 6 },
  harpooner: { cost: 3, maxPerWave: 4, packMin: 1, packMax: 2 },
  shieldGuard: { cost: 4, maxPerWave: 3, packMin: 1, packMax: 2 },
  bloater: { cost: 3, maxPerWave: 4, packMin: 1, packMax: 2 },
  tidecaller: { cost: 4, maxPerWave: 2, packMin: 1, packMax: 1 },
};

export const ROOM_TUNING = {
  waveRamp: 0.35,
  spawnRingMin: 8,
  spawnRingMax: 12,
  packSpread: 1.6,
  firstWaveDelaySec: 1.2,
  waveRestSec: 1.2,
  doorInset: 1.2,
  doorRadius: 1.7,
  entryInset: 3.5,
  rewardDelaySec: 0.8,
};

const EARLY = { swarm: 1 };
const MID = { swarm: 1, shooter: 0.45 };
const FULL = { swarm: 1, shooter: 0.45, charger: 0.3 };
const LATE = { swarm: 1, shooter: 0.45, charger: 0.3, spore: 0.3 };

export const STAGE_1_1: StageConfig = {
  id: "1-1",
  name: "Rừng Rễ Đen 1-1",
  chapter: 1,
  rooms: [
    { kind: "normal", halfSize: 13, waves: 2, budget: 18, pool: EARLY },
    { kind: "normal", halfSize: 14, waves: 2, budget: 26, pool: MID },
    { kind: "normal", halfSize: 15, waves: 3, budget: 35, pool: FULL },
    { kind: "normal", halfSize: 15, waves: 3, budget: 43, pool: FULL },
    { kind: "elite", halfSize: 16, waves: 2, budget: 24, pool: MID, fixed: [{ archetype: "elite", count: 1 }] },
    { kind: "normal", halfSize: 15, waves: 3, budget: 50, pool: LATE },
    { kind: "normal", halfSize: 16, waves: 3, budget: 57, pool: LATE },
    { kind: "normal", halfSize: 16, waves: 3, budget: 65, pool: LATE },
    { kind: "elite", halfSize: 17, waves: 3, budget: 52, pool: LATE, fixed: [{ archetype: "elite", count: 1 }] },
    { kind: "boss", halfSize: 18, waves: 1, budget: 0, pool: {}, fixed: [{ archetype: "boss", count: 1 }] },
  ],
  traits: ["blackRoots", "hungryMoon"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 480 }, { kind: "damageTaken", max: 220 }],
  baseHpMul: 1,
  baseDamageMul: 1,
  dropTier: 0,
  hpGrowthPerRoom: 0.09,
  damageGrowthPerRoom: 0.05,
};

function harderStage(
  base: StageConfig,
  o: Pick<StageConfig, "id" | "name" | "traits" | "stars" | "baseHpMul" | "baseDamageMul" | "dropTier"> & { budgetMul: number },
): StageConfig {
  return {
    ...base,
    id: o.id,
    name: o.name,
    traits: o.traits,
    stars: o.stars,
    baseHpMul: o.baseHpMul,
    baseDamageMul: o.baseDamageMul,
    dropTier: o.dropTier,
    rooms: base.rooms.map((r) => ({ ...r, budget: Math.round(r.budget * o.budgetMul) })),
  };
}

export const STAGE_1_2: StageConfig = harderStage(STAGE_1_1, {
  id: "1-2",
  name: "Rừng Rễ Đen 1-2",
  traits: ["blackRoots", "thickBark"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 510 }, { kind: "damageTaken", max: 260 }],
  baseHpMul: 1.3,
  baseDamageMul: 1.2,
  dropTier: 1,
  budgetMul: 1.1,
});

export const STAGE_1_3: StageConfig = harderStage(STAGE_1_1, {
  id: "1-3",
  name: "Rừng Rễ Đen 1-3",
  traits: ["blackRoots", "hungryMoon", "bloodFrenzy"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 540 }, { kind: "damageTaken", max: 300 }],
  baseHpMul: 1.75,
  baseDamageMul: 1.4,
  dropTier: 2,
  budgetMul: 1.2,
});

interface ChapterKit {
  chapter: number;
  name: string;
  early: Record<string, number>;
  mid: Record<string, number>;
  full: Record<string, number>;
  elite: string;
  boss: string;
}

function chapterStage(
  kit: ChapterKit,
  n: number,
  o: Pick<StageConfig, "traits" | "stars" | "baseHpMul" | "baseDamageMul" | "dropTier"> & { budgetMul: number },
): StageConfig {
  const b = (v: number) => Math.round(v * o.budgetMul);
  const { early, mid, full } = kit;
  const elite = [{ archetype: kit.elite, count: 1 }];
  return {
    id: `${kit.chapter}-${n}`,
    name: `${kit.name} ${kit.chapter}-${n}`,
    chapter: kit.chapter,
    rooms: [
      { kind: "normal", halfSize: 13, waves: 2, budget: b(20), pool: early },
      { kind: "normal", halfSize: 14, waves: 2, budget: b(28), pool: mid },
      { kind: "normal", halfSize: 15, waves: 3, budget: b(37), pool: full },
      { kind: "normal", halfSize: 15, waves: 3, budget: b(45), pool: full },
      { kind: "elite", halfSize: 16, waves: 2, budget: b(26), pool: mid, fixed: elite },
      { kind: "normal", halfSize: 15, waves: 3, budget: b(52), pool: full },
      { kind: "normal", halfSize: 16, waves: 3, budget: b(59), pool: full },
      { kind: "normal", halfSize: 16, waves: 3, budget: b(67), pool: full },
      { kind: "elite", halfSize: 17, waves: 3, budget: b(54), pool: full, fixed: elite },
      { kind: "boss", halfSize: 18, waves: 1, budget: 0, pool: {}, fixed: [{ archetype: kit.boss, count: 1 }] },
    ],
    traits: o.traits,
    stars: o.stars,
    baseHpMul: o.baseHpMul,
    baseDamageMul: o.baseDamageMul,
    dropTier: o.dropTier,
    hpGrowthPerRoom: 0.09,
    damageGrowthPerRoom: 0.05,
  };
}

const CRYSTAL: ChapterKit = {
  chapter: 2,
  name: "Hang Tinh Thể",
  early: { crawler: 1, shardling: 0.25 },
  mid: { crawler: 1, shardling: 0.4, leaper: 0.3 },
  full: { crawler: 1, shardling: 0.4, leaper: 0.3, geomancer: 0.25, golem: 0.2 },
  elite: "elite2",
  boss: "boss2",
};

const SUNKEN: ChapterKit = {
  chapter: 3,
  name: "Thành Chìm",
  early: { drowned: 1, harpooner: 0.3 },
  mid: { drowned: 1, harpooner: 0.4, shieldGuard: 0.3 },
  full: { drowned: 1, harpooner: 0.4, shieldGuard: 0.3, bloater: 0.3, tidecaller: 0.2 },
  elite: "elite3",
  boss: "boss3",
};

export const STAGE_2_1 = chapterStage(CRYSTAL, 1, {
  traits: ["crystalVeins"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 540 }, { kind: "damageTaken", max: 320 }],
  baseHpMul: 1.9,
  baseDamageMul: 1.8,
  dropTier: 3,
  budgetMul: 1,
});
export const STAGE_2_2 = chapterStage(CRYSTAL, 2, {
  traits: ["crystalVeins", "echo"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 570 }, { kind: "damageTaken", max: 360 }],
  baseHpMul: 2.3,
  baseDamageMul: 2.0,
  dropTier: 4,
  budgetMul: 1.1,
});
export const STAGE_2_3 = chapterStage(CRYSTAL, 3, {
  traits: ["crystalVeins", "echo", "hungryMoon"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 600 }, { kind: "damageTaken", max: 400 }],
  baseHpMul: 2.8,
  baseDamageMul: 2.2,
  dropTier: 5,
  budgetMul: 1.2,
});

export const STAGE_3_1 = chapterStage(SUNKEN, 1, {
  traits: ["risingTide"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 600 }, { kind: "damageTaken", max: 420 }],
  baseHpMul: 3.1,
  baseDamageMul: 2.35,
  dropTier: 6,
  budgetMul: 1,
});
export const STAGE_3_2 = chapterStage(SUNKEN, 2, {
  traits: ["risingTide", "heavyWater"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 630 }, { kind: "damageTaken", max: 460 }],
  baseHpMul: 3.5,
  baseDamageMul: 2.4,
  dropTier: 7,
  budgetMul: 1.1,
});
export const STAGE_3_3 = chapterStage(SUNKEN, 3, {
  traits: ["risingTide", "heavyWater", "bloodFrenzy"],
  stars: [{ kind: "clear" }, { kind: "time", seconds: 660 }, { kind: "damageTaken", max: 500 }],
  baseHpMul: 4.0,
  baseDamageMul: 2.55,
  dropTier: 8,
  budgetMul: 1.2,
});

export const STAGES: Record<string, StageConfig> = Object.fromEntries(
  [STAGE_1_1, STAGE_1_2, STAGE_1_3, STAGE_2_1, STAGE_2_2, STAGE_2_3, STAGE_3_1, STAGE_3_2, STAGE_3_3].map((x) => [x.id, x]),
);

export const DEFAULT_STAGE = STAGE_1_1;

export const TUTORIAL_STAGE: StageConfig = {
  id: "tut",
  name: "Sân Tập",
  chapter: 1,
  rooms: [
    { kind: "normal", halfSize: 12, waves: 2, budget: 9, pool: EARLY },
    { kind: "normal", halfSize: 13, waves: 2, budget: 16, pool: { swarm: 1, charger: 0.6 } },
    { kind: "elite", halfSize: 14, waves: 1, budget: 6, pool: EARLY, fixed: [{ archetype: "elite", count: 1 }] },
  ],
  traits: ["training"],
  stars: [{ kind: "clear" }],
  baseHpMul: 0.55,
  baseDamageMul: 0.4,
  dropTier: 0,
  hpGrowthPerRoom: 0.1,
  damageGrowthPerRoom: 0.05,
};

export function stageById(id: string): StageConfig | undefined {
  return STAGES[id] ?? (id === TUTORIAL_STAGE.id ? TUTORIAL_STAGE : undefined);
}

export function isTutorialStage(id: string): boolean {
  return id === TUTORIAL_STAGE.id;
}

export function getTrait(id: string): TraitDef | undefined {
  return TRAITS[id];
}
