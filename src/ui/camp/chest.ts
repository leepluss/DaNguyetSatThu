import { playUi } from "../../audio/index";
import "./chest.css";
import "./chestFx.css";
import { CHEST_LIST } from "../../data/chests";
import type { ChestDef } from "../../data/chests";
import { EQUIP_TUNING, RARITIES } from "../../data/equipment";
import type { Rarity } from "../../data/equipment";
import { onLangChange, t } from "../i18n";
import { escapeHtml, groupNumber, itemName, itemSlot, rarityName, slotName } from "../runText";
import { chestDesc, chestName } from "../storyText";
import { AURA_HOST, JUICE_COLORS, auraHtml, burstAt, hasAura, punch, shake } from "../juice";
import { itemArtHtml, preloadArt } from "./art";
import { CAMP_ICONS, SLOT_ICONS } from "./campIcons";
import { sealArt } from "../icons";
import { chestStageHtml, mountChestArt } from "./chest/art";
import { openAskHtml, pityRingHtml, poolHtml, sourcesHtml, tenSureHtml } from "./chestExtra";
import { showConfirm } from "./confirmPopup";
import type { ConfirmPopup } from "./confirmPopup";
import { createChestReveal } from "./chest/reveal";
import type { RevealItem } from "./chest/reveal";
import { createScreenFrame, setText } from "./screenFrame";
import { costHtml, failText } from "./stages";
import type { Toast } from "./toast";
import type { CampScreen, CampScreenDeps } from "./types";

function pctText(p: number): string {
  const s = p >= 10 || Math.abs(p - Math.round(p)) < 0.05 ? String(Math.round(p)) : p.toFixed(1);
  return `${t("num.decimal") === "," ? s.replace(".", ",") : s}%`;
}

const PITY_HOT = 5;

export function createChestScreen(deps: CampScreenDeps, toast: Toast): CampScreen {
  const meta = deps.ctx.meta;
  const f = createScreenFrame(deps.host, "nst-ch", () => deps.requestClose());
  f.body.innerHTML = `<div class="nst-ch-left">
      ${chestStageHtml("idle")}
      <div class="nst-ch-float pity"></div>
      <div class="nst-ch-buy">
        <button type="button" class="nst-camp-btn ghost nst-ch-open" data-count="1"></button>
        <button type="button" class="nst-camp-btn nst-ch-open" data-count="10"></button>
      </div>
    </div>
    <div class="nst-camp-card nst-ch-side nst-camp-scroll">
      <div class="nst-ch-tabs"></div>
      <div class="nst-ch-headrow"><div class="nst-ch-name"></div><div class="nst-ch-opened"></div></div>
      <div class="nst-ch-rates"></div>
      <div class="nst-ch-poolbox"></div>
      <div class="nst-ch-earn"></div>
    </div>`;
  const q = <T extends HTMLElement>(sel: string): T => f.body.querySelector(sel) as T;
  const stage = q<HTMLElement>(".nst-ch-stage.idle");
  const stageBox = stage.querySelector(".nst-ch-box") as HTMLElement;
  const tabs = q<HTMLElement>(".nst-ch-tabs");
  const nameEl = q<HTMLElement>(".nst-ch-name");
  const openedEl = q<HTMLElement>(".nst-ch-opened");
  const pity = q<HTMLElement>(".nst-ch-float.pity");
  const rates = q<HTMLElement>(".nst-ch-rates");
  const poolEl = q<HTMLElement>(".nst-ch-poolbox");
  const earnEl = q<HTMLElement>(".nst-ch-earn");
  const openBtns = Array.from(f.body.querySelectorAll<HTMLButtonElement>(".nst-ch-buy .nst-ch-open"));
  preloadArt();
  mountChestArt(stage);

  let chestId = CHEST_LIST[0]?.id ?? "";
  let lastCount = 1;
  let ask: ConfirmPopup | null = null;
  const reveal = createChestReveal({ host: f.body, frameRoot: f.root, face: cardFace });

  const chest = (): ChestDef | undefined => CHEST_LIST.find((c) => c.id === chestId) ?? CHEST_LIST[0];
  const cache = new Map<HTMLElement, string>();
  const setHtml = (el: HTMLElement, html: string): void => {
    if (cache.get(el) === html) return;
    cache.set(el, html);
    el.innerHTML = html;
  };
  const costPill = (cost: number): string =>
    costHtml("crystal", cost).replace("nst-camp-cost crystal", `nst-camp-cost crystal${cost > meta.data.crystal ? " short" : ""}`);

  function render(): void {
    const c = chest();
    setText(f.kicker, t("chest.kicker"));
    setText(f.title, t("chest.title"));
    f.close.setAttribute("aria-label", t("set.back"));
    setHtml(
      f.headExtra,
      `<span class="nst-camp-pill crystal nst-ch-have" title="${escapeHtml(t("res.crystal"))}">${sealArt("crystal")}<b>${groupNumber(meta.data.crystal)}</b></span>`,
    );
    if (!c) {
      setText(nameEl, "");
      return;
    }
    setHtml(
      tabs,
      CHEST_LIST.length > 1
        ? CHEST_LIST.map((x) => `<button type="button" class="${x.id === c.id ? "on" : ""}" data-chest="${x.id}">${escapeHtml(chestName(x.id))}</button>`).join("")
        : "",
    );
    tabs.classList.toggle("on", CHEST_LIST.length > 1);
    setText(nameEl, chestName(c.id));
    nameEl.title = chestDesc(c.id);
    setText(openedEl, t("chest.opened", { n: groupNumber(meta.data.chest?.opened ?? 0) }));

    const since = Math.max(0, meta.data.chest?.sinceEpic ?? 0);
    const until = since >= c.pityEpic ? 1 : c.pityEpic - since + 1;
    pity.classList.toggle("hot", until <= PITY_HOT);
    pity.title = `${t("chest.pityLabel")}: ${until <= 1 ? t("chest.pityNext", { rarity: rarityName("epic") }) : t("chest.pity", { n: until, rarity: rarityName("epic") })}. ${t("chest.pityReset", { epic: rarityName("epic"), legend: rarityName("legend") })}`;
    setHtml(pity, pityRingHtml(since, c.pityEpic));

    const gRarity: Rarity = RARITIES[Math.max(0, Math.min(4, c.tenGuarantee))] ?? "rare";
    for (const b of openBtns) {
      const count = Number(b.dataset.count);
      const cost = meta.chestCost(c.id, count);
      const save = count > 1 && c.cost > 0 ? Math.round((1 - cost / (c.cost * count)) * 100) : 0;
      const label = t(count === 10 ? "chest.open10" : "chest.open1");
      const full = c.cost * count;
      const was = save > 0 ? `<s class="nst-ch-was">${groupNumber(full)}</s>` : "";
      const sure = count === 10 ? tenSureHtml(gRarity) : "";
      if (count === 10) b.title = t("chest.guarantee10", { rarity: rarityName(gRarity) });
      setHtml(b, `<span class="nst-ch-oprow"><span>${escapeHtml(label)}</span>${was}${costPill(cost)}</span>${sure}${save > 0 ? `<em class="nst-ch-save">-${save}%</em>` : ""}`);
      b.classList.toggle("off", cost > meta.data.crystal);
    }

    const sum = c.weights.reduce((a, w) => a + Math.max(0, w), 0) || 1;
    let bar = "";
    let rows = "";
    RARITIES.forEach((r, i) => {
      const w = Math.max(0, c.weights[i] ?? 0);
      if (w <= 0) return;
      bar += `<i class="nst-camp-rar-${r}" style="flex:${w} 1 0"></i>`;
      rows += `<div class="nst-ch-rate nst-camp-rar-${r}"><i></i><span class="nst-camp-rar-text">${escapeHtml(rarityName(r))}</span><b>${pctText((w / sum) * 100)}</b></div>`;
    });
    const bagFull = meta.data.items.filter((it) => !meta.isEquipped(it.uid)).length >= EQUIP_TUNING.bagSize;
    setHtml(
      rates,
      `<div class="nst-camp-label">${escapeHtml(t("chest.rates"))}</div><span class="nst-ch-ratebar">${bar}</span><div class="nst-ch-ratelist">${rows}</div>
       ${bagFull ? `<div class="nst-ch-note bad">${escapeHtml(t("chest.bagFull"))}</div>` : ""}`,
    );
    setHtml(poolEl, poolHtml(meta));
    setHtml(earnEl, sourcesHtml(meta.data));
    reveal.relang(againHtml());
    syncAgain();
  }

  function syncAgain(): void {
    const c = chest();
    const btn = reveal.el.querySelector<HTMLElement>(".nst-ch-again");
    if (btn && c) btn.classList.toggle("off", meta.chestCost(c.id, lastCount) > meta.data.crystal);
  }

  function againHtml(): string {
    const c = chest();
    if (!c) return "";
    return `<span>${escapeHtml(t("chest.openN", { n: lastCount }))}</span>${costPill(meta.chestCost(c.id, lastCount))}`;
  }

  function cardFace(d: RevealItem): string {
    const slot = itemSlot(d.item);
    const r = d.item.rarity;
    const sub = d.salvaged
      ? `<em class="nst-ch-salv">${escapeHtml(t("chest.salvaged", { n: groupNumber(d.gold) }))}</em>`
      : `<em>${escapeHtml(slot ? slotName(slot) : "")}</em>`;
    const glow = hasAura(r) && !d.salvaged;
    const shine = r === "epic" || r === "legend" ? `<i class="nst-shine" aria-hidden="true"></i>` : "";
    return `${shine}<span class="nst-camp-item nst-camp-rar-${r}${glow ? ` ${AURA_HOST}` : ""}${d.salvaged ? " salvaged" : ""}">${glow ? auraHtml(r, d.item.uid) : ""}${itemArtHtml(d.item.defId)}${slot ? SLOT_ICONS[slot] : ""}${d.salvaged ? `<span class="nst-loot-salvmark" aria-hidden="true">${CAMP_ICONS.gold}</span>` : ""}</span>
      <b>${escapeHtml(itemName(d.item))}</b><small class="nst-camp-rar-text">${escapeHtml(rarityName(r))}</small>${sub}`;
  }

  function openChest(count: number): void {
    const c = chest();
    if (!c) return;
    const cost = meta.chestCost(c.id, count);
    if (cost > meta.data.crystal) {
      toast.show(t("chest.short", { n: groupNumber(cost - meta.data.crystal) }), true);
      keep(shake(stageBox, { amp: 4, ms: 300 }));
      return;
    }
    const r = meta.openChest(c.id, count);
    if (!r.ok) {
      toast.show(failText(r.reason), true);
      return;
    }
    lastCount = count;
    const drawn: RevealItem[] = [
      ...r.items.map((item) => ({ item, gold: 0, salvaged: false })),
      ...r.salvaged.map((s) => ({ item: s.item, gold: s.gold, salvaged: true })),
    ];
    reveal.relang(againHtml());
    syncAgain();
    reveal.play(drawn);
  }

  function pressOpen(count: number): void {
    const c = chest();
    if (!c) return;
    const cost = meta.chestCost(c.id, count);
    if (cost > meta.data.crystal || ask?.isOpen()) {
      openChest(count);
      return;
    }
    const sure: Rarity | null = count >= 10 ? (RARITIES[Math.max(0, Math.min(4, c.tenGuarantee))] ?? "rare") : null;
    ask = showConfirm(f.root, {
      cls: "nst-ch-ask",
      icon: CAMP_ICONS.chest,
      yesIcon: CAMP_ICONS.crystal,
      tone: "primary",
      title: t("chest.ask.title", { n: count, s: count > 1 ? "s" : "" }),
      text: "",
      html: openAskHtml({ count, cost, full: c.cost * count, have: meta.data.crystal, sure }),
      yes: t("chest.ask.yes"),
      no: t("chest.ask.no"),
      onYes: () => openChest(count),
      onClose: () => {
        ask = null;
      },
    });
  }

  const keep = (a: Animation | null): void => void a;

  function pokeChest(): void {
    keep(punch(stageBox, { scale: 1.08, ms: 320, rot: -3 }));
    keep(shake(stageBox, { amp: 3, ms: 320, delay: 80 }));
    burstAt(stageBox, { colors: [JUICE_COLORS.crimson, "#ffb070", JUICE_COLORS.paper], count: 12, speed: [120, 320], life: [0.4, 0.8], size: [1.6, 3.6], kinds: ["spark", "dot"], angle: -90, spread: 140, gravity: 260, radius: 30 });
    playUi("click", 0.5);
  }

  f.body.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    if (reveal.isOn()) {
      if (reveal.isRevealing()) {
        reveal.tap();
        return;
      }
      if (el.closest(".nst-ch-done")) {
        playUi("confirm", 0.7);
        reveal.close(true);
      } else if (el.closest(".nst-ch-again")) {
        openChest(lastCount);
      }
      return;
    }
    const tab = el.closest<HTMLElement>("[data-chest]");
    if (tab?.dataset.chest) {
      chestId = tab.dataset.chest;
      render();
      return;
    }
    const b = el.closest<HTMLElement>(".nst-ch-open");
    if (b) {
      pressOpen(Number(b.dataset.count) || 1);
      return;
    }
    if (el.closest(".nst-ch-stage.idle .nst-ch-box")) pokeChest();
  });

  const offs = [
    meta.onChange(() => {
      if (f.isOpen()) render();
    }),
    onLangChange(() => {
      if (f.isOpen()) render();
    }),
  ];

  return {
    open(): void {
      reveal.close(false);
      render();
      f.setOpen(true);
    },
    close(): void {
      ask?.close();
      reveal.close(false);
      f.setOpen(false);
    },
    isOpen: () => f.isOpen(),
    handleEscape(): boolean {
      if (!ask?.isOpen()) return false;
      ask.close();
      return true;
    },
    dispose(): void {
      ask?.close();
      reveal.dispose();
      for (const off of offs) off();
      f.root.remove();
    },
  };
}
