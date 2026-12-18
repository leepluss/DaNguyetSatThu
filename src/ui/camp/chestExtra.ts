import { CHAPTERS, ECONOMY } from "../../data/chapters";
import { DEPTH_MAX, depthFirstClearCrystal } from "../../data/depth";
import { EQUIP_LIST, EQUIP_SLOTS, RARITIES } from "../../data/equipment";
import type { Rarity } from "../../data/equipment";
import { STAGES } from "../../data/stages";
import { chapterStars, depthCleared, depthOpen, milestoneKey } from "../../meta/progress";
import type { MetaApi, SaveData } from "../../meta/types";
import { registerStrings, t } from "../i18n";
import { escapeHtml, groupNumber, rarityName, slotName } from "../runText";
import { itemArtHtml } from "./art";
import { CAMP_ICONS, SLOT_ICONS } from "./campIcons";

export interface CrystalSources {
  stars: { left: number; crystal: number };
  milestones: { ready: number; left: number; crystal: number };
  depth: { open: boolean; crystal: number };
  victory: number;
}

export function crystalSources(d: Readonly<SaveData>): CrystalSources {
  let left = 0;
  for (const s of Object.values(STAGES)) {
    const got = d.stages[s.id]?.stars ?? [];
    for (let i = 0; i < s.stars.length; i++) if (got[i] !== true) left++;
  }
  let ready = 0;
  let mLeft = 0;
  let mCrystal = 0;
  for (const ch of CHAPTERS) {
    const have = chapterStars(d, ch.id);
    for (const m of ch.milestones) {
      if (d.milestones[milestoneKey(ch.id, m.stars)] === true) continue;
      mLeft++;
      mCrystal += m.crystal;
      if (have >= m.stars) ready++;
    }
  }
  let deep = 0;
  for (const id of Object.keys(STAGES)) {
    for (let k = depthCleared(d, id) + 1; k <= DEPTH_MAX; k++) deep += depthFirstClearCrystal(k);
  }
  return {
    stars: { left, crystal: left * ECONOMY.crystalPerNewStar },
    milestones: { ready, left: mLeft, crystal: mCrystal },
    depth: { open: depthOpen(d), crystal: deep },
    victory: ECONOMY.crystalVictory,
  };
}

export function pityRingHtml(since: number, pity: number): string {
  const n = Math.max(0, Math.min(since, pity));
  const frac = pity > 0 ? n / pity : 0;
  const until = since >= pity ? 1 : pity - since + 1;
  const len = 2 * Math.PI * 42;
  const epic = rarityName("epic");
  const cap = until <= 1 ? t("chest.x.pityNow") : t("chest.x.pityIn", { n: until });
  return `<span class="nst-ch-ring${until <= 5 ? " hot" : ""}">
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" class="bg"/><circle cx="50" cy="50" r="42" class="fg" stroke-dasharray="${(frac * len).toFixed(1)} ${len.toFixed(1)}"/></svg>
      <b>${n}<small>/${pity}</small></b></span>
    <span class="nst-ch-fltext"><em class="nst-camp-rar-epic nst-camp-rar-text">${escapeHtml(epic)}</em><span>${escapeHtml(cap)}</span></span>`;
}

export function tenSureHtml(rarity: Rarity): string {
  return `<small class="nst-ch-sure">${escapeHtml(t("chest.x.tenAtLeast")).replace("{r}", `<em class="nst-camp-rar-${rarity} nst-camp-rar-text">${escapeHtml(rarityName(rarity))}</em>`)}</small>`;
}

export function poolHtml(meta: MetaApi): string {
  let seen = 0;
  const cell = (d: (typeof EQUIP_LIST)[number]): string => {
    const v = meta.itemSeen(d.id);
    if (v < 0) return `<span class="nst-ch-pcell unknown"><span class="nst-camp-item">${SLOT_ICONS[d.slot]}</span><i>?</i></span>`;
    seen++;
    const r: Rarity = RARITIES[Math.min(4, v)] ?? "common";
    return `<span class="nst-ch-pcell" title="${escapeHtml(rarityName(r))}"><span class="nst-camp-item nst-camp-rar-${r}">${itemArtHtml(d.id)}</span></span>`;
  };
  const rows = EQUIP_SLOTS.map((slot) => {
    const defs = EQUIP_LIST.filter((d) => d.slot === slot);
    if (defs.length === 0) return "";
    const got = defs.filter((d) => meta.itemSeen(d.id) >= 0).length;
    return `<div class="nst-ch-prow${got === defs.length ? " full" : ""}"><span class="nst-ch-pslot" title="${escapeHtml(slotName(slot))}">${SLOT_ICONS[slot]}</span>${defs.map(cell).join("")}<span class="nst-ch-pn"><small>${escapeHtml(slotName(slot))}</small><b>${got}/${defs.length}</b></span></div>`;
  }).join("");
  return `<div class="nst-ch-sec"><span class="nst-camp-label">${escapeHtml(t("chest.x.pool"))}</span><b>${seen}/${EQUIP_LIST.length}</b></div>
    <div class="nst-ch-pool">${rows}</div>`;
}

export function sourcesHtml(d: Readonly<SaveData>): string {
  const s = crystalSources(d);
  const chip = (icon: string, label: string, value: string, extra = ""): string =>
    `<div class="nst-ch-src${extra}"><span class="nst-ch-srcico">${icon}</span><span class="nst-ch-srcl">${escapeHtml(label)}</span><b>${value}</b></div>`;
  const plus = (n: number): string => `+${groupNumber(n)}`;
  const rows = [
    chip("★", t("chest.x.stars", { n: s.stars.left }), s.stars.left > 0 ? plus(s.stars.crystal) : "✓", s.stars.left > 0 ? "" : " done"),
    chip("◆", t("chest.x.miles", { n: s.milestones.left }), s.milestones.left > 0 ? plus(s.milestones.crystal) : "✓", s.milestones.ready > 0 ? " ready" : s.milestones.left > 0 ? "" : " done"),
    chip("▼", t("chest.x.depth"), s.depth.open ? plus(s.depth.crystal) : t("chest.x.locked"), s.depth.open ? "" : " lock"),
    chip("⚔", t("chest.x.win"), plus(s.victory)),
  ];
  return `<div class="nst-ch-sec"><span class="nst-camp-label">${escapeHtml(t("chest.x.earn"))}</span><span class="nst-ch-srcgem">${CAMP_ICONS.crystal}</span></div>
    <div class="nst-ch-srcs">${rows.join("")}</div>`;
}

export interface OpenAsk {
  count: number;
  cost: number;
  full: number;
  have: number;
  sure: Rarity | null;
}

export function openAskHtml(a: OpenAsk): string {
  const gem = `<span class="nst-ch-cgem">${CAMP_ICONS.crystal}</span>`;
  const save = a.full > a.cost ? `<s>${groupNumber(a.full)}</s>` : "";
  const rows = [
    `<div class="nst-ch-crow"><span>${escapeHtml(t("chest.ask.cost"))}</span><b>${save}${gem}${groupNumber(a.cost)}</b></div>`,
    `<div class="nst-ch-crow dim"><span>${escapeHtml(t("chest.ask.left"))}</span><b>${gem}${groupNumber(Math.max(0, a.have - a.cost))}</b></div>`,
  ];
  const sure = a.sure ? `<div class="nst-ch-csure">${tenSureHtml(a.sure)}</div>` : "";
  return `<div class="nst-ch-cbody"><div class="nst-ch-ccount"><b>×${a.count}</b></div>${rows.join("")}${sure}</div>`;
}

registerStrings("vi", {
  "chest.ask.title": "Mở {n} rương?",
  "chest.ask.cost": "Giá",
  "chest.ask.left": "Còn lại",
  "chest.ask.yes": "Mở",
  "chest.ask.no": "Hủy",
  "chest.x.pityIn": "sau {n} rương",
  "chest.x.pityNow": "ở rương kế",
  "chest.x.tenAtLeast": "Ít nhất 1 trang bị {r}",
  "chest.x.pool": "Có thể nhận",
  "chest.x.earn": "Kiếm thêm tinh thể",
  "chest.x.stars": "{n} huy hiệu chưa lấy",
  "chest.x.miles": "{n} mốc chương",
  "chest.x.depth": "Vực sâu lần đầu",
  "chest.x.locked": "Chưa mở",
  "chest.x.win": "Mỗi lần thắng ải",
});

registerStrings("en", {
  "chest.ask.title": "Open {n} chest{s}?",
  "chest.ask.cost": "Cost",
  "chest.ask.left": "Left after",
  "chest.ask.yes": "Open",
  "chest.ask.no": "Cancel",
  "chest.x.pityIn": "within {n} chests",
  "chest.x.pityNow": "on the next chest",
  "chest.x.tenAtLeast": "At least 1 {r} item",
  "chest.x.pool": "Possible drops",
  "chest.x.earn": "Earn more crystals",
  "chest.x.stars": "{n} badges left",
  "chest.x.miles": "{n} chapter milestones",
  "chest.x.depth": "Abyss first clears",
  "chest.x.locked": "Locked",
  "chest.x.win": "Each stage win",
});
