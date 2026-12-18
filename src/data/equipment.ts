import type { StatKey } from "./metaStats";

export type EquipSlot = "weapon" | "helm" | "armor" | "gloves" | "boots" | "charm";

export const EQUIP_SLOTS: EquipSlot[] = ["weapon", "helm", "armor", "gloves", "boots", "charm"];

export const SLOT_NAMES: Record<EquipSlot, string> = {
  weapon: "Vũ khí",
  helm: "Mũ",
  armor: "Áo",
  gloves: "Tay",
  boots: "Chân",
  charm: "Phụ kiện",
};

export type Rarity = "common" | "fine" | "rare" | "epic" | "legend";

export const RARITIES: Rarity[] = ["common", "fine", "rare", "epic", "legend"];

export interface RarityDef {
  name: string;
  color: string;
  statMul: number;
  subCount: number;
  maxLevel: number;
  costMul: number;
}

export const RARITY: Record<Rarity, RarityDef> = {
  common: { name: "Thường", color: "#bfc3cc", statMul: 1, subCount: 0, maxLevel: 10, costMul: 1 },
  fine: { name: "Tốt", color: "#77d67f", statMul: 1.3, subCount: 1, maxLevel: 15, costMul: 1.5 },
  rare: { name: "Hiếm", color: "#5cb8ff", statMul: 1.65, subCount: 2, maxLevel: 20, costMul: 2.2 },
  epic: { name: "Sử thi", color: "#c58dff", statMul: 2.1, subCount: 3, maxLevel: 25, costMul: 3.2 },
  legend: { name: "Huyền thoại", color: "#ffb440", statMul: 2.7, subCount: 4, maxLevel: 30, costMul: 4.5 },
};

export interface EquipDef {
  id: string;
  slot: EquipSlot;
  name: string;
  flavor: string;
  main: { stat: StatKey; base: number; perLevel: number };
  second?: { stat: StatKey; base: number; perLevel: number };
}

export const EQUIP_LIST: EquipDef[] = [
  { id: "moonSickles", slot: "weapon", name: "Song Liêm Nguyệt Ảnh", flavor: "Đôi liềm cong phát cho mọi sát thủ của hội.", main: { stat: "dmgPct", base: 6, perLevel: 1.2 } },
  { id: "bloodFangs", slot: "weapon", name: "Huyết Nha", flavor: "Lưỡi liềm răng cưa, càng uống máu càng bén.", main: { stat: "dmgPct", base: 4.5, perLevel: 1 }, second: { stat: "critDmgPct", base: 6, perLevel: 1.2 } },
  { id: "shadeHood", slot: "helm", name: "Mũ Trùm Bóng Đêm", flavor: "Che nửa mặt, giấu luôn cả hơi thở.", main: { stat: "hp", base: 12, perLevel: 2.5 } },
  { id: "boneMask", slot: "helm", name: "Mặt Nạ Xương", flavor: "Đẽo từ xương hàm một con thú dưới Vực.", main: { stat: "hp", base: 9, perLevel: 2 }, second: { stat: "critPct", base: 1.5, perLevel: 0.25 } },
  { id: "nightMail", slot: "armor", name: "Giáp Dạ Hành", flavor: "Vảy thép mỏng nhuộm đen, không phản ánh trăng.", main: { stat: "hp", base: 14, perLevel: 3 }, second: { stat: "drPct", base: 1.5, perLevel: 0.3 } },
  { id: "rootBark", slot: "armor", name: "Áo Vỏ Rễ", flavor: "Vỏ rễ đen ép lớp, cứng hơn vẻ ngoài.", main: { stat: "drPct", base: 3, perLevel: 0.45 } },
  { id: "clawWraps", slot: "gloves", name: "Bao Tay Vuốt", flavor: "Quấn chặt cổ tay để nhát chém không lệch.", main: { stat: "critPct", base: 3, perLevel: 0.5 } },
  { id: "inkGrips", slot: "gloves", name: "Găng Mực Tàu", flavor: "Dính mực ấn chú, cầm liềm như cầm bút.", main: { stat: "critDmgPct", base: 9, perLevel: 1.8 } },
  { id: "silentSteps", slot: "boots", name: "Giày Vô Thanh", flavor: "Đế bọc da mềm, bước trên lá khô không một tiếng.", main: { stat: "movePct", base: 2, perLevel: 0.3 }, second: { stat: "hp", base: 5, perLevel: 1.2 } },
  { id: "marshBoots", slot: "boots", name: "Ủng Lội Vực", flavor: "Nặng, bền, đi qua bùn rễ không sa chân.", main: { stat: "roomHealPct", base: 1, perLevel: 0.2 }, second: { stat: "hp", base: 6, perLevel: 1.5 } },
  { id: "moonShard", slot: "charm", name: "Mảnh Trăng Vỡ", flavor: "Ấm lên mỗi khi có máu đổ gần bên.", main: { stat: "gaugePct", base: 6, perLevel: 1.1 } },
  { id: "debtCoin", slot: "charm", name: "Đồng Xu Nợ Máu", flavor: "Hội trả công bằng thứ này. Chưa ai đòi lại được.", main: { stat: "goldPct", base: 8, perLevel: 1.4 }, second: { stat: "killHeal", base: 0.3, perLevel: 0.06 } },
  { id: "shardEdge", slot: "weapon", name: "Liềm Tinh Thể", flavor: "Mài từ đá xanh ngọc của tầng hai, soi được cả điểm yếu của kẻ địch.", main: { stat: "dmgPct", base: 4, perLevel: 0.9 }, second: { stat: "critPct", base: 2, perLevel: 0.35 } },
  { id: "wardenHelm", slot: "helm", name: "Mũ Gác Thành", flavor: "Mũ sắt của lính Thành Chìm, gỉ nhưng chưa từng nứt.", main: { stat: "hp", base: 10, perLevel: 2.2 }, second: { stat: "drPct", base: 1, perLevel: 0.2 } },
  { id: "tideCoat", slot: "armor", name: "Áo Triều Đen", flavor: "Vải ngâm nước Vực trăm năm, vết thương khép nhanh hơn khi mặc nó.", main: { stat: "hp", base: 12, perLevel: 2.6 }, second: { stat: "roomHealPct", base: 0.8, perLevel: 0.15 } },
  { id: "shadowBinds", slot: "gloves", name: "Dây Quấn Ảnh Sát", flavor: "Của một sát thủ đời trước. Tay quấn nó ra đòn không do dự.", main: { stat: "critPct", base: 2.2, perLevel: 0.4 }, second: { stat: "dmgPct", base: 2, perLevel: 0.45 } },
  { id: "crystalTreads", slot: "boots", name: "Giày Đinh Tinh Thể", flavor: "Đế gắn mảnh tinh thể, bám chắc trên đá ướt.", main: { stat: "movePct", base: 1.6, perLevel: 0.25 }, second: { stat: "gaugePct", base: 3, perLevel: 0.6 } },
  { id: "bellShard", slot: "charm", name: "Mảnh Chuông Chìm", flavor: "Mảnh vỡ của chiếc chuông vẫn điểm canh dưới nước. Nghe nó, máu chảy chậm lại.", main: { stat: "killHeal", base: 0.5, perLevel: 0.1 }, second: { stat: "hp", base: 6, perLevel: 1.4 } },
];

export const EQUIPS: Record<string, EquipDef> = Object.fromEntries(EQUIP_LIST.map((e) => [e.id, e]));

export const SUB_STATS: { stat: StatKey; value: number; weight: number }[] = [
  { stat: "hp", value: 8, weight: 1.2 },
  { stat: "dmgPct", value: 2.5, weight: 1 },
  { stat: "critPct", value: 1.6, weight: 1 },
  { stat: "critDmgPct", value: 5, weight: 1 },
  { stat: "drPct", value: 1.4, weight: 0.8 },
  { stat: "gaugePct", value: 4, weight: 0.8 },
  { stat: "movePct", value: 1, weight: 0.5 },
  { stat: "killHeal", value: 0.25, weight: 0.5 },
  { stat: "roomHealPct", value: 0.6, weight: 0.6 },
  { stat: "goldPct", value: 4, weight: 0.6 },
];

export interface ItemInstance {
  uid: number;
  defId: string;
  rarity: Rarity;
  level: number;
  subs: { stat: StatKey; value: number }[];
}

export const EQUIP_TUNING = {
  subRoll: [0.8, 1.2] as [number, number],
  upgradeBase: 30,
  upgradeExp: 1.3,
  salvageBase: 30,
  salvageRefund: 0.5,
  bagSize: 100,
};

export const DROP_TABLE: number[][] = [
  [60, 30, 9, 1, 0],
  [42, 36, 17, 4.5, 0.5],
  [26, 36, 26, 10, 2],
  [14, 30, 32, 19, 5],
  [8, 24, 36, 25, 7],
  [4, 18, 38, 31, 9],
  [0, 12, 38, 38, 12],
  [0, 6, 34, 44, 16],
  [0, 0, 30, 48, 22],
];

export const STARTER_ITEMS: { defId: string; rarity: Rarity }[] = [
  { defId: "moonSickles", rarity: "common" },
  { defId: "shadeHood", rarity: "common" },
];
