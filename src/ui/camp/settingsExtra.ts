import { DEPTH_MAX } from "../../data/depth";
import { SIGIL_NODES } from "../../data/sigils";
import { STAGES } from "../../data/stages";
import type { SaveData } from "../../meta/types";
import { registerStrings } from "../i18n";
import { escapeHtml, groupNumber } from "../runText";

export const esc = escapeHtml;

export const TOUCH_ROWS: readonly (readonly [string, string])[] = [
  ["set.tc.stick", "keys.move"],
  ["set.tc.attack", "keys.attack"],
  ["set.tc.dash", "keys.dash"],
  ["set.tc.skills", "set.tc.skillsD"],
  ["set.tc.ult", "skill.ultFull"],
  ["set.tc.auto", "keys.auto"],
  ["set.tc.pause", "keys.pause"],
];

const SIGIL_TOTAL = SIGIL_NODES.reduce((a, n) => a + n.maxLevel, 0);
const STAR_TOTAL = Object.values(STAGES).reduce((a, s) => a + s.stars.length, 0);

export function progressTiles(d: Readonly<SaveData>): [string, string][] {
  let wins = 0;
  let stars = 0;
  for (const r of Object.values(d.stages)) {
    wins += r.clears;
    stars += r.stars.filter(Boolean).length;
  }
  const kills = Object.values(d.codex.kills).reduce((a, n) => a + n, 0);
  const deep = Math.max(0, ...Object.values(d.depths));
  const sigil = Object.values(d.sigils).reduce((a, n) => a + n, 0);
  return [
    ["set.p.runs", groupNumber(d.runs)],
    ["set.p.wins", groupNumber(wins)],
    ["set.p.kills", groupNumber(kills)],
    ["set.p.stars", `${stars}/${STAR_TOTAL}`],
    ["set.p.deep", deep > 0 ? `${deep}/${DEPTH_MAX}` : "—"],
    ["set.p.sigil", `${sigil}/${SIGIL_TOTAL}`],
    ["set.p.items", groupNumber(d.items.length)],
    ["set.p.chest", groupNumber(d.chest.opened)],
  ];
}

registerStrings("vi", {
  "set.ctrlTitle": "Điều khiển và hướng dẫn",
  "set.tab.audio": "Âm thanh",
  "set.tab.gfx": "Đồ họa",
  "set.tab.lang": "Ngôn ngữ",
  "set.tab.ctrl": "Điều khiển",
  "set.tab.save": "File lưu",
  "set.progTitle": "Tiến trình trên máy này",
  "set.p.runs": "Lần xuất trận",
  "set.p.wins": "Lần thắng ải",
  "set.p.kills": "Quái đã hạ",
  "set.p.stars": "Huy hiệu",
  "set.p.deep": "Vực sâu nhất",
  "set.p.sigil": "Nét ấn",
  "set.p.items": "Món đồ",
  "set.p.chest": "Rương đã mở",
  "set.tc.stick": "Cần trái",
  "set.tc.attack": "Nút đánh",
  "set.tc.dash": "Nút lướt",
  "set.tc.skills": "3 nút kỹ năng",
  "set.tc.skillsD": "chạm khi nút sáng",
  "set.tc.ult": "Nút tối thượng",
  "set.tc.auto": "Nút Tự đánh",
  "set.tc.pause": "Nút Tạm dừng",
});

registerStrings("en", {
  "set.ctrlTitle": "Controls and tutorial",
  "set.tab.audio": "Audio",
  "set.tab.gfx": "Graphics",
  "set.tab.lang": "Language",
  "set.tab.ctrl": "Controls",
  "set.tab.save": "Save file",
  "set.progTitle": "Progress on this device",
  "set.p.runs": "Runs",
  "set.p.wins": "Stage wins",
  "set.p.kills": "Kills",
  "set.p.stars": "Badges",
  "set.p.deep": "Deepest Abyss",
  "set.p.sigil": "Sigil levels",
  "set.p.items": "Items",
  "set.p.chest": "Chests opened",
  "set.tc.stick": "Left stick",
  "set.tc.attack": "Attack button",
  "set.tc.dash": "Dash button",
  "set.tc.skills": "3 skill buttons",
  "set.tc.skillsD": "tap when lit",
  "set.tc.ult": "Ultimate button",
  "set.tc.auto": "Auto battle button",
  "set.tc.pause": "Pause button",
});
