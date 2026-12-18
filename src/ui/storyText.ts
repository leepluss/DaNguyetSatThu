import "./i18n/strings";
import { CHESTS } from "../data/chests";
import { CODEX_ENEMY, enemyName as rawEnemyName } from "../data/codex";
import { MEMORIES } from "../data/memories";
import type { MemoryDef } from "../data/memories";
import { DIALOGUES, NPCS, STORY } from "../data/story";
import type { DialogueDef, NpcId, StoryPanel } from "../data/story";
import { stageById } from "../data/stages";
import { t, tData } from "./i18n";

export function enemyLabel(archetype: string): string {
  return tData("codexEnemy", archetype, "name", rawEnemyName(archetype));
}
export function enemyDesc(archetype: string): string {
  return tData("codexEnemy", archetype, "desc", CODEX_ENEMY[archetype]?.desc ?? "");
}
export function enemyTip(archetype: string): string {
  return tData("codexEnemy", archetype, "tip", CODEX_ENEMY[archetype]?.tip ?? "");
}

export function stageBossArchetype(stageId: string): string {
  const rooms = stageById(stageId)?.rooms ?? [];
  for (let i = rooms.length - 1; i >= 0; i--) {
    const r = rooms[i];
    if (r?.kind !== "boss") continue;
    for (const f of r.fixed ?? []) if (CODEX_ENEMY[f.archetype]?.rank === "boss" || f.archetype.startsWith("boss")) return f.archetype;
  }
  return "";
}

export function memoryTitle(m: MemoryDef): string {
  const raw = tData("memory", m.id, "title", m.title);
  if (raw) return raw;
  const idx = MEMORY_ORDER.get(m.id) ?? 0;
  return t("codex.memUntitled", { n: idx + 1 });
}
export function memoryParagraphs(m: MemoryDef): string[] {
  return m.text.map((p, i) => tData("memory", m.id, `text${i}`, p)).filter((p) => p.trim().length > 0);
}
export function memoryById(id: string): MemoryDef | undefined {
  return MEMORIES[id];
}
const MEMORY_ORDER = new Map<string, number>();
{
  const per = new Map<number, number>();
  for (const m of Object.values(MEMORIES)) {
    const n = per.get(m.chapter) ?? 0;
    MEMORY_ORDER.set(m.id, n);
    per.set(m.chapter, n + 1);
  }
}

export function storyPanel(id: string): StoryPanel | undefined {
  return STORY[id];
}
export function storyTitle(p: StoryPanel): string {
  return tData("story", p.id, "title", p.title) || storyFallbackName(p.id);
}
export function storyFallbackName(id: string): string {
  if (id === "prologue") return t("story.name.prologue");
  const m = /^ch(\d+)(Intro|Outro)$/.exec(id);
  if (!m) return id;
  return t(m[2] === "Intro" ? "story.name.intro" : "story.name.outro", { n: m[1] ?? "" });
}
export function storyPages(p: StoryPanel): string[] {
  return p.pages.map((s, i) => tData("story", p.id, `page${i}`, s)).filter((s) => s.trim().length > 0);
}
export function storyHasContent(id: string): boolean {
  const p = STORY[id];
  return !!p && storyPages(p).length > 0;
}

export function npcName(id: NpcId): string {
  const n = NPCS[id];
  return n ? tData("npc", id, "name", n.name) : id;
}
export function npcRole(id: NpcId): string {
  const n = NPCS[id];
  return n ? tData("npc", id, "role", n.role) : "";
}
export function npcIdleLines(id: NpcId): string[] {
  const n = NPCS[id];
  if (!n) return [];
  return n.idle.map((s, i) => tData("npc", id, `idle${i}`, s)).filter((s) => s.trim().length > 0);
}
export function dialogueLines(d: DialogueDef): { who: "npc" | "hero"; text: string }[] {
  return d.lines.map((l, i) => ({ who: l.who, text: tData("dialogue", d.id, `line${i}`, l.text) })).filter((l) => l.text.trim().length > 0);
}
export function dialoguesOf(npc: NpcId): DialogueDef[] {
  return DIALOGUES.filter((d) => d.npc === npc);
}

export function chestName(id: string): string {
  const c = CHESTS[id];
  return c ? tData("chest", id, "name", c.name) : id;
}
export function chestDesc(id: string): string {
  const c = CHESTS[id];
  return c ? tData("chest", id, "desc", c.desc) : "";
}

const BASE = import.meta.env.BASE_URL ?? "/";
export function storyImageUrl(file: string): string {
  return `${BASE}assets/story/${file}`;
}
export function heroAvatarUrl(): string {
  return `${BASE}assets/ui/hero_avatar.webp`;
}

export function mountHeroAvatar(el: HTMLElement): void {
  const url = heroAvatarUrl();
  void probeImage(url).then((ok) => {
    if (!ok || el.querySelector(".nst-avatar")) return;
    const img = document.createElement("img");
    img.className = "nst-avatar";
    img.src = url;
    img.alt = "";
    img.draggable = false;
    el.appendChild(img);
    el.classList.add("has-avatar");
  });
}
export function codexImageUrl(archetype: string): string {
  return `${BASE}assets/codex/${archetype}.webp`;
}

const probes = new Map<string, boolean | Promise<boolean>>();
export function imageKnown(url: string): boolean | undefined {
  const v = probes.get(url);
  return typeof v === "boolean" ? v : undefined;
}
export function probeImage(url: string): Promise<boolean> {
  const v = probes.get(url);
  if (typeof v === "boolean") return Promise.resolve(v);
  if (v) return v;
  const p = new Promise<boolean>((resolve) => {
    if (typeof Image === "undefined") {
      resolve(false);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = url;
  }).then((ok) => {
    probes.set(url, ok);
    return ok;
  });
  probes.set(url, p);
  return p;
}

export function initialOf(name: string): string {
  const ch = Array.from(name.trim())[0] ?? "?";
  return ch.toLocaleUpperCase();
}
