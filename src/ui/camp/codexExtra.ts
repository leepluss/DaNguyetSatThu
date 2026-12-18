import { CODEX_ENEMIES, CODEX_TUNING, type CodexEnemy, type EnemyRank } from "../../data/codex";
import { getEnemyStats, type EnemyAi } from "../../data/enemies";
import { EQUIP_LIST, EQUIP_SLOTS, RARITIES, RARITY, type EquipDef, type ItemInstance, type Rarity } from "../../data/equipment";
import { STAGES } from "../../data/stages";
import type { MetaApi } from "../../meta/types";
import { GLYPH, sealHtml } from "../icons";
import { registerStrings, t } from "../i18n";
import { escapeHtml, groupNumber, rarityName, slotName } from "../runText";
import { CAMP_ICONS } from "./campIcons";
import { statName, statValue } from "./equipment/kit";

export interface Appearance {
  stage: string;
  room: number;
  role: "pool" | "elite" | "boss";
}

export function enemyAppearances(id: string): Appearance[] {
  const out: Appearance[] = [];
  for (const s of Object.values(STAGES)) {
    for (let i = 0; i < s.rooms.length; i++) {
      const r = s.rooms[i];
      if (!r) continue;
      const fixed = r.fixed?.some((f) => f.archetype === id) ?? false;
      if (!fixed && !((r.pool[id] ?? 0) > 0)) continue;
      out.push({ stage: s.id, room: i + 1, role: fixed ? (r.kind === "boss" ? "boss" : "elite") : "pool" });
      break;
    }
  }
  return out;
}

const HUNT: Record<EnemyRank, readonly number[]> = {
  normal: [1, CODEX_TUNING.tipKills, 100, 300, 1000],
  elite: [1, 3, 10, 25, 50],
  boss: [1, 3, 5, 10, 20],
};

export function huntLevel(rank: EnemyRank, kills: number): { lv: number; next: number | null; prev: number } {
  const steps = HUNT[rank];
  let lv = 0;
  while (lv < steps.length && kills >= (steps[lv] ?? Infinity)) lv++;
  return { lv, next: lv < steps.length ? (steps[lv] ?? null) : null, prev: lv > 0 ? (steps[lv - 1] ?? 0) : 0 };
}

const STATS = CODEX_ENEMIES.map((e) => getEnemyStats(e.id));
const HP_MIN = Math.min(...STATS.map((s) => s.maxHp));
const HP_MAX = Math.max(...STATS.map((s) => s.maxHp));
const SPD_MAX = Math.max(...STATS.map((s) => s.moveSpeed));
const ARM_MAX = Math.max(1, ...STATS.map((s) => s.armor));

function meter(label: string, value: string, p: number, cls: string): string {
  const pct = Math.max(4, Math.min(100, p * 100));
  return `<div class="nst-cx-meter ${cls}"><span>${escapeHtml(label)}</span><i><i style="width:${pct.toFixed(1)}%"></i></i><b>${escapeHtml(value)}</b></div>`;
}

function fxChips(id: string): string[] {
  const s = getEnemyStats(id);
  const out = [t(`codex.ai.${s.ai satisfies EnemyAi}`)];
  if (Object.values(s.attacks).some((a) => a.projectile)) out.push(t("codex.fx.ranged"));
  if (s.armor > 0) out.push(t("codex.fx.armor"));
  if (s.frontGuard) out.push(t("codex.fx.guard"));
  if (s.deathBurst) out.push(t("codex.fx.burst"));
  return out;
}

function appearHtml(meta: MetaApi, id: string): string {
  const list = enemyAppearances(id);
  if (list.length === 0) return "";
  const chips = list
    .map((a) => {
      const open = meta.stageUnlocked(a.stage);
      const done = (meta.stageRecord(a.stage)?.clears ?? 0) > 0;
      const where = a.role === "boss" ? t("codex.where.boss") : a.role === "elite" ? t("codex.where.elite", { n: a.room }) : t("codex.where.room", { n: a.room });
      return `<span class="nst-cx-where${done ? " done" : open ? "" : " locked"}">${open ? "" : CAMP_ICONS.lock}<b>${escapeHtml(a.stage)}</b><small>${escapeHtml(where)}</small></span>`;
    })
    .join("");
  return `<div class="nst-cx-blk"><div class="nst-camp-label">${escapeHtml(t("codex.appear"))}</div><div class="nst-cx-wheres">${chips}</div></div>`;
}

export function enemyExtraHtml(meta: MetaApi, e: CodexEnemy, kills: number): string {
  if (kills <= 0) return appearHtml(meta, e.id);
  const s = getEnemyStats(e.id);
  const hpP = Math.log(s.maxHp / HP_MIN) / Math.log(HP_MAX / HP_MIN);
  const speedWord = s.moveSpeed >= 3.6 ? t("codex.spd.fast") : s.moveSpeed >= 2.4 ? t("codex.spd.mid") : t("codex.spd.slow");
  const profile = `<div class="nst-cx-blk"><div class="nst-camp-label">${escapeHtml(t("codex.profile"))}</div>
    <div class="nst-cx-meters">
      ${meter(t("codex.m.hp"), groupNumber(s.maxHp), hpP, "hp")}
      ${meter(t("codex.m.speed"), speedWord, s.moveSpeed / SPD_MAX, "spd")}
      ${meter(t("codex.m.armor"), s.armor > 0 ? groupNumber(s.armor) : t("codex.m.none"), s.armor / ARM_MAX, "arm")}
    </div>
    <div class="nst-cx-fx">${fxChips(e.id).map((c) => `<span>${escapeHtml(c)}</span>`).join("")}</div></div>`;

  const h = huntLevel(e.rank, kills);
  const steps = HUNT[e.rank];
  const pips = steps
    .map((n, i) => `<span class="nst-cx-pip${i < h.lv ? " got" : ""}${i === h.lv - 1 ? " cur" : ""}" title="${escapeHtml(t(`codex.hunt.${i + 1}`))} · ${groupNumber(n)}"><i></i><small>${groupNumber(n)}</small></span>`)
    .join("");
  const title = h.lv > 0 ? t(`codex.hunt.${h.lv}`) : "";
  const nextLine =
    h.next === null
      ? `<div class="nst-cx-huntnext max">${escapeHtml(t("codex.huntMax"))}</div>`
      : `<div class="nst-cx-huntnext">${escapeHtml(t("codex.huntNext", { n: groupNumber(h.next - kills), title: t(`codex.hunt.${h.lv + 1}`) }))}</div>
         <i class="nst-cx-bar"><i style="width:${(((kills - h.prev) / Math.max(1, h.next - h.prev)) * 100).toFixed(1)}%"></i></i>`;
  const hunt = `<div class="nst-cx-blk"><div class="nst-cx-hhead"><span class="nst-camp-label">${escapeHtml(t("codex.hunt"))}</span><b>${escapeHtml(title)}</b></div>
    <div class="nst-cx-pips">${pips}</div>${nextLine}</div>`;
  return profile + hunt + appearHtml(meta, e.id);
}

export function enemySummaryHtml(meta: MetaApi): string {
  let total = 0;
  let met = 0;
  let elites = 0;
  let bosses = 0;
  for (const e of CODEX_ENEMIES) {
    const k = meta.enemyKills(e.id);
    total += k;
    if (k > 0) met++;
    if (e.rank === "elite") elites += k;
    if (e.rank === "boss") bosses += k;
  }
  const tiles: [string, string, string][] = [
    [GLYPH.swords, t("codex.sum.kills"), groupNumber(total)],
    [GLYPH.skull, t("codex.sum.met"), `${met}/${CODEX_ENEMIES.length}`],
    [GLYPH.badge, t("codex.sum.elites"), groupNumber(elites)],
    [GLYPH.moon, t("codex.sum.bosses"), groupNumber(bosses)],
  ];
  const html = tiles
    .map(([g, k, v]) => `<div class="nst-cx-stile" title="${escapeHtml(k)}">${sealHtml(g)}<span class="nst-cx-stxt"><b>${escapeHtml(v)}</b><span>${escapeHtml(k)}</span></span></div>`)
    .join("");
  return `<div class="nst-cx-summary top"><div class="nst-cx-stiles">${html}</div></div>`;
}

function rarIdx(r: Rarity): number {
  return RARITIES.indexOf(r);
}

function ownedBest(items: readonly ItemInstance[]): ItemInstance | undefined {
  let best: ItemInstance | undefined;
  for (const it of items) if (!best || rarIdx(it.rarity) > rarIdx(best.rarity) || (it.rarity === best.rarity && it.level > best.level)) best = it;
  return best;
}

export function itemExtraHtml(meta: MetaApi, d: EquipDef, best: Rarity | null): string {
  if (!best) return `<div class="nst-cx-blk"><div class="nst-camp-label">${escapeHtml(t("codex.itemWhere"))}</div><div class="nst-cx-text muted small">${escapeHtml(t("codex.itemWhereText"))}</div></div>`;
  const mine = meta.data.items.filter((it) => it.defId === d.id);
  const top = ownedBest(mine);
  const worn = mine.find((it) => meta.isEquipped(it.uid));
  const ownLine =
    mine.length === 0
      ? `<div class="nst-cx-text muted small">${escapeHtml(t("codex.ownNone"))}</div>`
      : `<div class="nst-cx-own"><div><b>${mine.length}</b><span>${escapeHtml(t("codex.ownCount"))}</span></div>${
          top ? `<div><b class="nst-camp-rar-${top.rarity} nst-camp-rar-text">${escapeHtml(t("codex.ownLv", { r: rarityName(top.rarity), lv: top.level }))}</b><span>${escapeHtml(t("codex.ownBest"))}</span></div>` : ""
        }<div><b>${escapeHtml(worn ? t("codex.ownLv", { r: rarityName(worn.rarity), lv: worn.level }) : t("codex.ownNo"))}</b><span>${escapeHtml(t("codex.ownWorn"))}</span></div></div>`;
  const bi = rarIdx(best);
  const stats = [d.main, d.second].filter((m): m is NonNullable<typeof m> => !!m);
  const rows = RARITIES.map((r, i) => {
    const R = RARITY[r];
    const cells = stats
      .map((m) => `<span>${statValue(m.stat, m.base * R.statMul)} → ${statValue(m.stat, (m.base + m.perLevel * (R.maxLevel - 1)) * R.statMul)}</span>`)
      .join("");
    return `<div class="nst-cx-rrow nst-camp-rar-${r}${i <= bi ? " got" : ""}"><em><i></i>${escapeHtml(rarityName(r))}</em><small>${escapeHtml(t("codex.maxLv", { n: R.maxLevel }))}</small>${cells}</div>`;
  }).join("");
  const head = stats.map((m) => `<span>${escapeHtml(statName(m.stat))}</span>`).join("");
  return `<div class="nst-cx-blk"><div class="nst-camp-label">${escapeHtml(t("codex.own"))}</div>${ownLine}</div>
    <div class="nst-cx-blk"><div class="nst-camp-label">${escapeHtml(t("codex.byRar"))}</div>
    <div class="nst-cx-rtable" style="--cols:${stats.length}"><div class="nst-cx-rrow head"><em></em><small></small>${head}</div>${rows}</div>
    <div class="nst-cx-text muted small">${escapeHtml(t("codex.byRarNote"))}</div></div>`;
}

export function itemSummaryHtml(meta: MetaApi): string {
  const seen = EQUIP_LIST.filter((d) => meta.itemSeen(d.id) >= 0);
  const reach = RARITIES.map((r, i) => {
    const n = EQUIP_LIST.filter((d) => meta.itemSeen(d.id) >= i).length;
    return `<div class="nst-cx-stile nst-camp-rar-${r}"><b class="nst-camp-rar-text">${n}</b><span>${escapeHtml(rarityName(r))}</span></div>`;
  }).join("");
  const slots = EQUIP_SLOTS.map((s) => {
    const all = EQUIP_LIST.filter((d) => d.slot === s);
    const n = all.filter((d) => meta.itemSeen(d.id) >= 0).length;
    return `<div class="nst-cx-chrow"><span>${escapeHtml(slotName(s))}</span><i class="nst-cx-bar"><i style="width:${((n / Math.max(1, all.length)) * 100).toFixed(1)}%"></i></i><b>${n}/${all.length}</b></div>`;
  }).join("");
  return `<div class="nst-cx-summary"><div class="nst-cx-sec">${escapeHtml(t("codex.isum.title", { n: seen.length, m: EQUIP_LIST.length }))}</div>
    <div class="nst-cx-isub">${escapeHtml(t("codex.isum.reach"))}</div><div class="nst-cx-stiles five">${reach}</div>
    <div class="nst-cx-isub">${escapeHtml(t("codex.isum.slots"))}</div><div class="nst-cx-slotgrid">${slots}</div></div>`;
}

registerStrings("vi", {
  "codex.profile": "Hồ sơ chiến đấu",
  "codex.m.hp": "Máu gốc",
  "codex.m.speed": "Tốc độ",
  "codex.m.armor": "Giáp",
  "codex.m.none": "Không",
  "codex.spd.fast": "Nhanh",
  "codex.spd.mid": "Vừa",
  "codex.spd.slow": "Chậm",
  "codex.ai.dummy": "Bia tập",
  "codex.ai.swarm": "Vây theo bầy",
  "codex.ai.shooter": "Đánh từ xa",
  "codex.ai.charger": "Lao húc",
  "codex.ai.elite": "Thân giáp nặng",
  "codex.ai.boss": "Trùm nhiều pha",
  "codex.ai.caster": "Phép dưới chân",
  "codex.ai.exploder": "Tự nổ",
  "codex.ai.leaper": "Vồ nhảy",
  "codex.fx.ranged": "Có đòn bắn",
  "codex.fx.armor": "Vỡ giáp thì choáng",
  "codex.fx.guard": "Khiên chặn phía trước",
  "codex.fx.burst": "Nổ khi chết",
  "codex.hunt": "Danh hiệu săn",
  "codex.hunt.1": "Đã gặp",
  "codex.hunt.2": "Quen mặt",
  "codex.hunt.3": "Thợ săn",
  "codex.hunt.4": "Khắc tinh",
  "codex.hunt.5": "Ác mộng của loài",
  "codex.huntNext": "Hạ thêm {n} con để đạt «{title}»",
  "codex.huntMax": "Đã đạt danh hiệu cao nhất",
  "codex.appear": "Xuất hiện ở",
  "codex.where.room": "từ phòng {n}",
  "codex.where.elite": "phòng tinh anh {n}",
  "codex.where.boss": "phòng trùm",
  "codex.sum.title": "Sổ săn",
  "codex.sum.kills": "Tổng số đã hạ",
  "codex.sum.met": "Loài đã gặp",
  "codex.sum.elites": "Tinh anh đã hạ",
  "codex.sum.bosses": "Trùm đã hạ",
  "codex.own": "Trong túi của ngươi",
  "codex.ownNone": "Hiện không giữ món nào loại này.",
  "codex.ownCount": "Đang giữ",
  "codex.ownBest": "Tốt nhất",
  "codex.ownWorn": "Đang mặc",
  "codex.ownNo": "Không",
  "codex.ownLv": "{r} cấp {lv}",
  "codex.byRar": "Chỉ số theo độ hiếm",
  "codex.maxLv": "tối đa cấp {n}",
  "codex.byRarNote": "Cấp 1 → cấp tối đa, chưa tính dòng phụ ngẫu nhiên.",
  "codex.itemWhere": "Kiếm ở đâu",
  "codex.itemWhereText": "Rơi ngẫu nhiên ở mọi ải và trong Rương Nguyệt Ảnh. Ải càng khó, độ hiếm càng cao.",
  "codex.isum.title": "Bộ sưu tập {n}/{m}",
  "codex.isum.reach": "Số loại đã đạt tới độ hiếm",
  "codex.isum.slots": "Theo ô trang bị",
});

registerStrings("en", {
  "codex.profile": "Combat profile",
  "codex.m.hp": "Base HP",
  "codex.m.speed": "Speed",
  "codex.m.armor": "Armor",
  "codex.m.none": "None",
  "codex.spd.fast": "Fast",
  "codex.spd.mid": "Medium",
  "codex.spd.slow": "Slow",
  "codex.ai.dummy": "Training dummy",
  "codex.ai.swarm": "Swarms",
  "codex.ai.shooter": "Ranged",
  "codex.ai.charger": "Charges",
  "codex.ai.elite": "Heavy armor",
  "codex.ai.boss": "Multi-phase boss",
  "codex.ai.caster": "Ground magic",
  "codex.ai.exploder": "Explodes",
  "codex.ai.leaper": "Leaps",
  "codex.fx.ranged": "Has projectiles",
  "codex.fx.armor": "Stunned when armor breaks",
  "codex.fx.guard": "Front shield",
  "codex.fx.burst": "Bursts on death",
  "codex.hunt": "Hunter title",
  "codex.hunt.1": "Met",
  "codex.hunt.2": "Familiar",
  "codex.hunt.3": "Hunter",
  "codex.hunt.4": "Bane",
  "codex.hunt.5": "Nightmare of its kind",
  "codex.huntNext": "Defeat {n} more to become «{title}»",
  "codex.huntMax": "Highest title reached",
  "codex.appear": "Found in",
  "codex.where.room": "from room {n}",
  "codex.where.elite": "elite room {n}",
  "codex.where.boss": "boss room",
  "codex.sum.title": "Hunting log",
  "codex.sum.kills": "Total kills",
  "codex.sum.met": "Species met",
  "codex.sum.elites": "Elites slain",
  "codex.sum.bosses": "Bosses slain",
  "codex.own": "In your bag",
  "codex.ownNone": "You hold none of this item right now.",
  "codex.ownCount": "Held",
  "codex.ownBest": "Best",
  "codex.ownWorn": "Equipped",
  "codex.ownNo": "No",
  "codex.ownLv": "{r} Lv {lv}",
  "codex.byRar": "Stats by rarity",
  "codex.maxLv": "max Lv {n}",
  "codex.byRarNote": "Level 1 → max level, random sub-stats not included.",
  "codex.itemWhere": "Where to find",
  "codex.itemWhereText": "Drops at random in every stage and from the Moonshade Chest. Harder stages drop higher rarities.",
  "codex.isum.title": "Collection {n}/{m}",
  "codex.isum.reach": "Item kinds reaching each rarity",
  "codex.isum.slots": "By slot",
});
