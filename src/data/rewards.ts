import type { MetaBonus } from "./metaStats";

export type RewardCategory = "variant" | "orb" | "stat" | "combo";

export type OrbElement = "fire" | "ice" | "lightning" | "poison" | "shadow";

export interface OrbSlot {
  element: OrbElement;
  level: number;
}

export interface PlayerMods {
  maxHpAdd: number;
  damageMul: number;
  critChanceAdd: number;
  critMultAdd: number;
  attackSpeedMul: number;
  moveSpeedMul: number;
  gaugeGainMul: number;
  damageTakenMul: number;
  healOnKill: number;

  crescentCount: number;
  crescentSideDamage: number;
  dashBlastDamage: number;
  dashChargesAdd: number;
  dashRechargeMul: number;
  pursuitTargetsAdd: number;
  pursuitDamageMul: number;
  whirlRadiusMul: number;
  whirlDamageMul: number;
  markDamageAdd: number;
  backstabBonusAdd: number;
  finisherWaveMul: number;
  eclipseDurationAdd: number;

  roomHealAdd: number;

  lowHpDamageAdd: number;
  fullHpDamageAdd: number;
  lowTargetDamageAdd: number;
  bigDamageAdd: number;
  comboTimeMul: number;
  thornsDamage: number;
  critHeal: number;
  hitSlowChance: number;
  hitPoisonDps: number;
  critMarkChance: number;
  killBlastDamage: number;
  killGauge: number;

  slowedDamageAdd: number;
  poisonMarks: number;
  eclipseDamageAdd: number;
  eclipseKillHealMul: number;
  afterimageCrit: number;
  critChain: number;
  executeBelow: number;
  thornsMul: number;

  orbs: OrbSlot[];
}

export function defaultMods(): PlayerMods {
  return {
    maxHpAdd: 0,
    damageMul: 1,
    critChanceAdd: 0,
    critMultAdd: 0,
    attackSpeedMul: 1,
    moveSpeedMul: 1,
    gaugeGainMul: 1,
    damageTakenMul: 1,
    healOnKill: 0,
    crescentCount: 1,
    crescentSideDamage: 0,
    dashBlastDamage: 0,
    dashChargesAdd: 0,
    dashRechargeMul: 1,
    pursuitTargetsAdd: 0,
    pursuitDamageMul: 1,
    whirlRadiusMul: 1,
    whirlDamageMul: 1,
    markDamageAdd: 0,
    backstabBonusAdd: 0,
    finisherWaveMul: 0,
    eclipseDurationAdd: 0,
    roomHealAdd: 0,
    lowHpDamageAdd: 0,
    fullHpDamageAdd: 0,
    lowTargetDamageAdd: 0,
    bigDamageAdd: 0,
    comboTimeMul: 1,
    thornsDamage: 0,
    critHeal: 0,
    hitSlowChance: 0,
    hitPoisonDps: 0,
    critMarkChance: 0,
    killBlastDamage: 0,
    killGauge: 0,
    slowedDamageAdd: 0,
    poisonMarks: 0,
    eclipseDamageAdd: 0,
    eclipseKillHealMul: 1,
    afterimageCrit: 0,
    critChain: 0,
    executeBelow: 0,
    thornsMul: 1,
    orbs: [],
  };
}

export interface RewardDef {
  id: string;
  category: RewardCategory;
  name: string;
  desc: string[];
  maxLevel: number;
  weight: number;
  instant?: boolean;
  requires?: readonly string[];
  apply(mods: PlayerMods, level: number): void;
}

function combo(id: string, requires: readonly [string, string], name: string, desc: string, apply: (m: PlayerMods) => void): RewardDef {
  return { id, category: "combo", name, desc: [desc], maxLevel: 1, weight: 1.4, requires, apply: (m) => apply(m) };
}

function at(table: readonly number[], level: number): number {
  return table[Math.min(level, table.length) - 1] ?? 0;
}

function orb(element: OrbElement, name: string, desc: string[]): RewardDef {
  return {
    id: `orb_${element}`,
    category: "orb",
    name,
    desc,
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.orbs.push({ element, level: lv });
    },
  };
}

export const MEND_HEAL_PCT = 0.3;

export const REWARD_LIST: RewardDef[] = [
  {
    id: "vitality",
    category: "stat",
    name: "Huyết Khí",
    desc: ["Máu tối đa +25", "Máu tối đa +50", "Máu tối đa +80"],
    maxLevel: 3,
    weight: 1,
    apply: (m, lv) => {
      m.maxHpAdd += at([25, 50, 80], lv);
    },
  },
  {
    id: "edge",
    category: "stat",
    name: "Liêm Sắc",
    desc: ["Sát thương +10%", "Sát thương +20%", "Sát thương +32%"],
    maxLevel: 3,
    weight: 1,
    apply: (m, lv) => {
      m.damageMul *= 1 + at([0.1, 0.2, 0.32], lv);
    },
  },
  {
    id: "keenEye",
    category: "stat",
    name: "Nhãn Lực",
    desc: ["Chí mạng +10%", "Chí mạng +20%", "Chí mạng +30%"],
    maxLevel: 3,
    weight: 1,
    apply: (m, lv) => {
      m.critChanceAdd += at([0.1, 0.2, 0.3], lv);
    },
  },
  {
    id: "cruelty",
    category: "stat",
    name: "Tàn Nhẫn",
    desc: ["Sát thương chí mạng +25%", "Sát thương chí mạng +50%", "Sát thương chí mạng +80%"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.critMultAdd += at([0.25, 0.5, 0.8], lv);
    },
  },
  {
    id: "swiftness",
    category: "stat",
    name: "Tật Phong",
    desc: ["Tốc đánh +8%", "Tốc đánh +16%", "Tốc đánh +24%"],
    maxLevel: 3,
    weight: 1,
    apply: (m, lv) => {
      m.attackSpeedMul *= 1 + at([0.08, 0.16, 0.24], lv);
    },
  },
  {
    id: "fleetFoot",
    category: "stat",
    name: "Khinh Thân",
    desc: ["Tốc chạy +7%", "Tốc chạy +14%", "Tốc chạy +21%"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.moveSpeedMul *= 1 + at([0.07, 0.14, 0.21], lv);
    },
  },
  {
    id: "bloodthirst",
    category: "stat",
    name: "Khát Máu",
    desc: ["Giết quái hồi 1 máu", "Giết quái hồi 2 máu", "Giết quái hồi 3 máu"],
    maxLevel: 3,
    weight: 0.9,
    apply: (m, lv) => {
      m.healOnKill += at([1, 2, 3], lv);
    },
  },
  {
    id: "moonHunger",
    category: "stat",
    name: "Nguyệt Cơ",
    desc: ["Nạp Huyết Nguyệt +20%", "Nạp Huyết Nguyệt +40%", "Nạp Huyết Nguyệt +60%"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.gaugeGainMul *= 1 + at([0.2, 0.4, 0.6], lv);
    },
  },
  {
    id: "ironSkin",
    category: "stat",
    name: "Thiết Bì",
    desc: ["Sát thương nhận vào -8%", "Sát thương nhận vào -15%", "Sát thương nhận vào -22%"],
    maxLevel: 3,
    weight: 0.9,
    apply: (m, lv) => {
      m.damageTakenMul *= 1 - at([0.08, 0.15, 0.22], lv);
    },
  },

  {
    id: "crescentSplit",
    category: "variant",
    name: "Tam Nguyệt Trảm",
    desc: [
      "Nguyệt Trảm tách 3 sóng, sóng bên gây 40% sát thương gốc",
      "Nguyệt Trảm tách 3 sóng, sóng bên gây 65% sát thương gốc",
      "Nguyệt Trảm tách 5 sóng, sóng bên gây 65% sát thương gốc",
    ],
    maxLevel: 3,
    weight: 0.9,
    apply: (m, lv) => {
      m.crescentCount = lv >= 3 ? 5 : 3;
      m.crescentSideDamage = lv >= 2 ? 0.65 : 0.4;
    },
  },
  {
    id: "afterimage",
    category: "variant",
    name: "Ảnh Phân Thân",
    desc: [
      "Ảnh Bộ để lại phân thân nổ gây 30 sát thương",
      "Ảnh Bộ để lại phân thân nổ gây 50 sát thương",
      "Ảnh Bộ để lại phân thân nổ gây 75 sát thương",
    ],
    maxLevel: 3,
    weight: 0.9,
    apply: (m, lv) => {
      m.dashBlastDamage = at([30, 50, 75], lv);
    },
  },
  {
    id: "shadowStep",
    category: "variant",
    name: "Liên Ảnh Bộ",
    desc: ["Thêm 1 lần lướt", "Thêm 1 lần lướt, hồi lướt nhanh hơn 20%", "Thêm 2 lần lướt, hồi lướt nhanh hơn 20%"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.dashChargesAdd = lv >= 3 ? 2 : 1;
      m.dashRechargeMul = lv >= 2 ? 0.8 : 1;
    },
  },
  {
    id: "pursuitChain",
    category: "variant",
    name: "Truy Ảnh Liên Hoàn",
    desc: [
      "Truy Ảnh nối thêm 1 mục tiêu, sát thương +10%",
      "Truy Ảnh nối thêm 2 mục tiêu, sát thương +20%",
      "Truy Ảnh nối thêm 3 mục tiêu, sát thương +30%",
    ],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.pursuitTargetsAdd = lv;
      m.pursuitDamageMul = 1 + 0.1 * lv;
    },
  },
  {
    id: "whirlStorm",
    category: "variant",
    name: "Cuồng Phong Vũ",
    desc: [
      "Loạn Vũ rộng hơn 15%, sát thương +20%",
      "Loạn Vũ rộng hơn 30%, sát thương +40%",
      "Loạn Vũ rộng hơn 45%, sát thương +60%",
    ],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.whirlRadiusMul = 1 + 0.15 * lv;
      m.whirlDamageMul = 1 + 0.2 * lv;
    },
  },
  {
    id: "executioner",
    category: "variant",
    name: "Hành Hình",
    desc: [
      "Quái bị đánh dấu nhận thêm 15% sát thương",
      "Quái bị đánh dấu nhận thêm 30% sát thương",
      "Quái bị đánh dấu nhận thêm 45% sát thương",
    ],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.markDamageAdd = 0.15 * lv;
    },
  },
  {
    id: "backstabber",
    category: "variant",
    name: "Ám Sát",
    desc: ["Đánh sau lưng quái thêm 20% sát thương", "Đánh sau lưng quái thêm 40% sát thương", "Đánh sau lưng quái thêm 60% sát thương"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.backstabBonusAdd = 0.2 * lv;
    },
  },
  {
    id: "finisherWave",
    category: "variant",
    name: "Liêm Phong",
    desc: [
      "Đòn thứ tư phóng một sóng kiếm gây 60% sát thương gốc",
      "Đòn thứ tư phóng một sóng kiếm gây 100% sát thương gốc",
      "Đòn thứ tư phóng một sóng kiếm gây 140% sát thương gốc",
    ],
    maxLevel: 3,
    weight: 0.9,
    apply: (m, lv) => {
      m.finisherWaveMul = at([0.6, 1, 1.4], lv);
    },
  },
  {
    id: "longEclipse",
    category: "variant",
    name: "Trường Thực",
    desc: ["Huyết Nguyệt Thực dài thêm 2 giây", "Huyết Nguyệt Thực dài thêm 4 giây", "Huyết Nguyệt Thực dài thêm 6 giây"],
    maxLevel: 3,
    weight: 0.6,
    apply: (m, lv) => {
      m.eclipseDurationAdd = 2 * lv;
    },
  },

  {
    id: "bloodRage",
    category: "stat",
    name: "Huyết Chiến",
    desc: ["Khi máu dưới 50%, sát thương +15%", "Khi máu dưới 50%, sát thương +30%", "Khi máu dưới 50%, sát thương +45%"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.lowHpDamageAdd += at([0.15, 0.3, 0.45], lv);
    },
  },
  {
    id: "firstStrike",
    category: "stat",
    name: "Tiên Phát",
    desc: ["Đánh quái còn đầy máu: sát thương +25%", "Đánh quái còn đầy máu: sát thương +50%", "Đánh quái còn đầy máu: sát thương +80%"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.fullHpDamageAdd += at([0.25, 0.5, 0.8], lv);
    },
  },
  {
    id: "reaper",
    category: "variant",
    name: "Đoạt Mệnh",
    desc: ["Quái dưới 30% máu nhận thêm 15% sát thương", "Quái dưới 30% máu nhận thêm 30% sát thương", "Quái dưới 30% máu nhận thêm 45% sát thương"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.lowTargetDamageAdd += at([0.15, 0.3, 0.45], lv);
    },
  },
  {
    id: "giantSlayer",
    category: "stat",
    name: "Đồ Long",
    desc: ["Sát thương lên tinh anh và trùm +12%", "Sát thương lên tinh anh và trùm +24%", "Sát thương lên tinh anh và trùm +36%"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.bigDamageAdd += at([0.12, 0.24, 0.36], lv);
    },
  },
  {
    id: "comboKeep",
    category: "stat",
    name: "Liên Kích",
    desc: ["Chuỗi đòn giữ lâu hơn 30%", "Chuỗi đòn giữ lâu hơn 60%", "Chuỗi đòn giữ lâu hơn 100%"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.comboTimeMul *= 1 + at([0.3, 0.6, 1], lv);
    },
  },
  {
    id: "thorns",
    category: "stat",
    name: "Gai Huyết",
    desc: ["Bị quái đánh trúng thì phản 10 sát thương", "Bị quái đánh trúng thì phản 18 sát thương", "Bị quái đánh trúng thì phản 28 sát thương"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.thornsDamage += at([10, 18, 28], lv);
    },
  },
  {
    id: "breath",
    category: "stat",
    name: "Dưỡng Khí",
    desc: ["Qua phòng hồi thêm 5% máu tối đa", "Qua phòng hồi thêm 10% máu tối đa", "Qua phòng hồi thêm 15% máu tối đa"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.roomHealAdd += at([0.05, 0.1, 0.15], lv);
    },
  },
  {
    id: "critHeal",
    category: "stat",
    name: "Huyết Ẩm",
    desc: ["Đòn chí mạng hồi 1 máu", "Đòn chí mạng hồi 2 máu", "Đòn chí mạng hồi 3 máu"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.critHeal += at([1, 2, 3], lv);
    },
  },
  {
    id: "moonTide",
    category: "stat",
    name: "Tràn Nguyệt",
    desc: ["Mỗi lần giết quái nạp thêm 3 Huyết Nguyệt", "Mỗi lần giết quái nạp thêm 5 Huyết Nguyệt", "Mỗi lần giết quái nạp thêm 8 Huyết Nguyệt"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.killGauge += at([3, 5, 8], lv);
    },
  },
  {
    id: "frostEdge",
    category: "variant",
    name: "Hàn Nhận",
    desc: [
      "Đòn đánh có 15% cơ hội làm chậm quái 35% trong 1,5 giây",
      "Đòn đánh có 25% cơ hội làm chậm quái 35% trong 1,5 giây",
      "Đòn đánh có 35% cơ hội làm chậm quái 35% trong 1,5 giây",
    ],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.hitSlowChance = at([0.15, 0.25, 0.35], lv);
    },
  },
  {
    id: "venomEdge",
    category: "variant",
    name: "Độc Nhận",
    desc: ["Đòn đánh tẩm độc, rút 3 máu mỗi giây trong 2 giây", "Đòn đánh tẩm độc, rút 5 máu mỗi giây trong 2 giây", "Đòn đánh tẩm độc, rút 8 máu mỗi giây trong 2 giây"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.hitPoisonDps = at([3, 5, 8], lv);
    },
  },
  {
    id: "moonSeal",
    category: "variant",
    name: "Ấn Nguyệt",
    desc: ["Đòn chí mạng có 40% cơ hội đánh dấu quái", "Đòn chí mạng có 70% cơ hội đánh dấu quái", "Đòn chí mạng luôn đánh dấu quái"],
    maxLevel: 3,
    weight: 0.7,
    apply: (m, lv) => {
      m.critMarkChance = at([0.4, 0.7, 1], lv);
    },
  },
  {
    id: "bloodBurst",
    category: "variant",
    name: "Huyết Bạo",
    desc: ["Quái chết phát nổ, gây 15 sát thương xung quanh", "Quái chết phát nổ, gây 25 sát thương xung quanh", "Quái chết phát nổ, gây 40 sát thương xung quanh"],
    maxLevel: 3,
    weight: 0.8,
    apply: (m, lv) => {
      m.killBlastDamage = at([15, 25, 40], lv);
    },
  },

  combo("frostfire", ["orb_fire", "orb_ice"], "Băng Hỏa Tương Khắc", "Quái đang bị làm chậm nhận thêm 35% sát thương", (m) => {
    m.slowedDamageAdd += 0.35;
  }),
  combo("venomShade", ["orb_poison", "orb_shadow"], "Độc Ảnh Song Sát", "Quái trúng độc được tính là đã bị đánh dấu", (m) => {
    m.poisonMarks = 1;
  }),
  combo("bloodFeast", ["bloodthirst", "moonHunger"], "Huyết Nguyệt Cuồng Yến", "Trong Huyết Nguyệt Thực: sát thương +25%, hồi máu khi giết gấp 3", (m) => {
    m.eclipseDamageAdd += 0.25;
    m.eclipseKillHealMul *= 3;
  }),
  combo("phantomKill", ["afterimage", "backstabber"], "Ảnh Sát Tuyệt Kỹ", "Phân thân nổ luôn chí mạng và đánh dấu quái", (m) => {
    m.afterimageCrit = 1;
  }),
  combo("stormChain", ["orb_lightning", "keenEye"], "Lôi Nhãn Liên Kích", "Đòn chí mạng phóng sét sang 2 quái gần đó, mỗi tia 40% sát thương", (m) => {
    m.critChain = 2;
  }),
  combo("deathMark", ["reaper", "executioner"], "Tử Thần Phán Quyết", "Quái thường dưới 15% máu bị kết liễu ngay khi trúng đòn", (m) => {
    m.executeBelow = Math.max(m.executeBelow, 0.15);
  }),
  combo("ironThorns", ["ironSkin", "thorns"], "Thiết Gai Phản Chấn", "Gai Huyết phản gấp 3 sát thương và làm quái choáng", (m) => {
    m.thornsMul *= 3;
  }),

  orb("fire", "Hỏa Luân", [
    "Cầu lửa bay quanh người, gây 13 sát thương mỗi lần chạm",
    "Cầu lửa gây 19 sát thương mỗi lần chạm",
    "Cầu lửa gây 26 sát thương mỗi lần chạm",
  ]),
  orb("ice", "Băng Luân", [
    "Cầu băng gây 10 sát thương và làm chậm 30% trong 2 giây",
    "Cầu băng gây 14 sát thương và làm chậm 40% trong 2,5 giây",
    "Cầu băng gây 19 sát thương và làm chậm 50% trong 3 giây",
  ]),
  orb("lightning", "Lôi Luân", [
    "Cầu sét gây 9 sát thương, nhảy sang 1 quái gần đó",
    "Cầu sét gây 13 sát thương, nhảy sang 2 quái gần đó",
    "Cầu sét gây 18 sát thương, nhảy sang 3 quái gần đó",
  ]),
  orb("poison", "Độc Luân", [
    "Cầu độc gây 5 sát thương và rút 5 máu mỗi giây trong 3 giây",
    "Cầu độc gây 7 sát thương và rút 8 máu mỗi giây trong 3 giây",
    "Cầu độc gây 9 sát thương và rút 12 máu mỗi giây trong 3 giây",
  ]),
  orb("shadow", "Ảnh Luân", [
    "Cầu bóng tối gây 8 sát thương và đánh dấu quái",
    "Cầu bóng tối gây 12 sát thương và đánh dấu quái",
    "Cầu bóng tối gây 17 sát thương và đánh dấu quái",
  ]),

  {
    id: "mend",
    category: "stat",
    name: "Hồi Sinh Lực",
    desc: ["Hồi ngay 30% máu tối đa"],
    maxLevel: 1,
    weight: 0,
    instant: true,
    apply: () => {},
  },
];

export const REWARDS: Record<string, RewardDef> = Object.fromEntries(REWARD_LIST.map((r) => [r.id, r]));

export function getReward(id: string): RewardDef | undefined {
  return REWARDS[id];
}

export interface OrbLevel {
  damage: number;
  slow: number;
  slowSec: number;
  chains: number;
  poisonDps: number;
  poisonSec: number;
  mark: boolean;
}

function orbLevel(damage: number, extra: Partial<OrbLevel> = {}): OrbLevel {
  return { damage, slow: 0, slowSec: 0, chains: 0, poisonDps: 0, poisonSec: 0, mark: false, ...extra };
}

export const ORBS: Record<OrbElement, OrbLevel[]> = {
  fire: [orbLevel(13), orbLevel(19), orbLevel(26)],
  ice: [
    orbLevel(10, { slow: 0.3, slowSec: 2 }),
    orbLevel(14, { slow: 0.4, slowSec: 2.5 }),
    orbLevel(19, { slow: 0.5, slowSec: 3 }),
  ],
  lightning: [orbLevel(9, { chains: 1 }), orbLevel(13, { chains: 2 }), orbLevel(18, { chains: 3 })],
  poison: [
    orbLevel(5, { poisonDps: 5, poisonSec: 3 }),
    orbLevel(7, { poisonDps: 8, poisonSec: 3 }),
    orbLevel(9, { poisonDps: 12, poisonSec: 3 }),
  ],
  shadow: [orbLevel(8, { mark: true }), orbLevel(12, { mark: true }), orbLevel(17, { mark: true })],
};

export const REWARD_TUNING = {
  orbOrbitRadius: 2.3,
  orbRadius: 0.55,
  orbSpeedDeg: 150,
  orbRehitSec: 0.8,
  chainRange: 4.5,
  chainDamageMul: 0.6,
  dashBlastRadius: 2.6,
  dashBlastDelaySec: 0.45,
  crescentSpreadDeg: 16,
  healOnRoomClearPct: 0.08,
  lowHpPct: 0.5,
  lowTargetPct: 0.3,
  hitSlowAmount: 0.35,
  hitSlowSec: 1.5,
  hitPoisonSec: 2,
  killBlastRadius: 2.4,
  killBlastDelayTicks: 6,
  critChainRange: 4.5,
  critChainMul: 0.4,
  thornsStaggerSec: 0.5,
};

export function rewardRequirementsMet(def: RewardDef, owned: Readonly<Record<string, number>>): boolean {
  if (!def.requires) return true;
  for (const id of def.requires) if ((owned[id] ?? 0) <= 0) return false;
  return true;
}

export function computeMods(levels: Readonly<Record<string, number>>, bonus?: MetaBonus | null): PlayerMods {
  const mods = defaultMods();
  if (bonus) {
    mods.maxHpAdd = bonus.maxHpAdd;
    mods.damageMul = bonus.damageMul;
    mods.critChanceAdd = bonus.critChanceAdd;
    mods.critMultAdd = bonus.critMultAdd;
    mods.damageTakenMul = bonus.damageTakenMul;
    mods.gaugeGainMul = bonus.gaugeGainMul;
    mods.moveSpeedMul = bonus.moveSpeedMul;
    mods.healOnKill = bonus.healOnKill;
    mods.roomHealAdd = bonus.roomHealAdd;
  }
  for (const r of REWARD_LIST) {
    const lv = levels[r.id] ?? 0;
    if (lv > 0 && !r.instant) r.apply(mods, Math.min(lv, r.maxLevel));
  }
  return mods;
}
