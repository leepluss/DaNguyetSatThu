export interface ChestDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  cost10: number;
  weights: number[];
  tenGuarantee: number;
  pityEpic: number;
}

export const CHEST_LIST: ChestDef[] = [
  {
    id: "moon",
    name: "Rương Nguyệt Ảnh",
    desc: "Rương của hội gửi xuống Vực. Mở mười rương một lượt chắc chắn có đồ Hiếm. Ba mươi rương liền không ra Sử thi thì rương kế chắc chắn ra.",
    cost: 30,
    cost10: 270,
    weights: [0, 50, 36, 12, 2],
    tenGuarantee: 2,
    pityEpic: 30,
  },
];

export const CHESTS: Record<string, ChestDef> = Object.fromEntries(CHEST_LIST.map((c) => [c.id, c]));
