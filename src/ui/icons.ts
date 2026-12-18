const S = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';

const ART_BASE = import.meta.env?.BASE_URL ?? "/";

export type SkillArt = "attack" | "dash" | "skill1" | "skill2" | "skill3" | "ultimate";

export function skillArtUrl(slot: SkillArt): string {
  return `${ART_BASE}assets/ui/skills/${slot}.webp`;
}

export function skillImg(slot: SkillArt, cls = "nst-skill-img"): string {
  return `<img class="${cls}" src="${skillArtUrl(slot)}" alt="" draggable="false" decoding="async">`;
}

export const ICONS: Readonly<Record<SkillArt, string>> = {
  attack: skillImg("attack"),
  dash: skillImg("dash"),
  skill1: skillImg("skill1"),
  skill2: skillImg("skill2"),
  skill3: skillImg("skill3"),
  ultimate: skillImg("ultimate"),
};

const F = 'fill="currentColor"';

export type SealArt = "equip" | "sigil" | "chest" | "codex" | "gold" | "crystal" | "shard" | "badge" | "check" | "hourglass" | "gem";

const SMALL_SEALS: ReadonlySet<SealArt> = new Set(["gold", "crystal", "shard", "badge", "check", "hourglass", "gem"]);

const RES_SEALS: ReadonlySet<SealArt> = new Set(["gold", "crystal", "shard"]);

export function sealArtUrl(name: SealArt): string {
  return `${ART_BASE}assets/ui/seal/${name}${SMALL_SEALS.has(name) ? "_s" : ""}.webp`;
}

export function sealArt(name: SealArt, cls = ""): string {
  const all = `${SMALL_SEALS.has(name) ? " sm" : ""}${RES_SEALS.has(name) ? ` res res-${name}` : ""}${cls ? ` ${cls}` : ""}`;
  return `<span class="nst-wseal${all}" aria-hidden="true"><img src="${sealArtUrl(name)}" alt="" draggable="false" decoding="async"></span>`;
}

export function sealHtml(svgInner: string, cls = ""): string {
  return `<span class="nst-bseal${cls ? ` ${cls}` : ""}" aria-hidden="true"><svg viewBox="0 0 48 48">${svgInner}</svg></span>`;
}

export const TRAIT_GLYPHS: Readonly<Record<string, string>> = {
  blackRoots: `<g ${S} stroke-width="3.4"><path d="M24 5 V22 M24 22 Q16 26 13 36 Q12 40 8 42 M24 22 Q32 26 35 36 Q36 40 40 42 M24 22 V43 M18 30 Q14 31 11 28 M30 30 Q34 31 37 28"/></g>`,
  hungryMoon: `<path ${F} d="M30 5 A19 19 0 1 0 43 35 A15 15 0 1 1 30 5Z"/><path ${F} d="M14 33 L17 41 L20 34 L23 42 L26 35Z" opacity=".9"/>`,
  thickBark: `<path ${F} d="M24 4 L40 10 Q40 31 24 44 Q8 31 8 10Z"/><g fill="none" stroke="#3a0610" stroke-width="2.6" stroke-linecap="round"><path d="M18 14 Q16 22 19 30 M26 12 Q24 21 27 33 M32 17 Q31 23 32 28"/></g>`,
  crystalVeins: `<path ${F} d="M24 3 L33 15 L28 44 H20 L15 15Z"/><path ${F} d="M10 18 L16 24 L14 40 H9 L6 25Z M38 18 L42 25 L39 40 H34 L32 24Z" opacity=".75"/>`,
  echo: `<circle cx="24" cy="24" r="5" ${F}/><g ${S} stroke-width="3.2"><path d="M15 15 A13 13 0 0 0 15 33 M33 15 A13 13 0 0 1 33 33"/><path d="M9 9 A21 21 0 0 0 9 39 M39 9 A21 21 0 0 1 39 39" opacity=".65"/></g>`,
  risingTide: `<g ${S} stroke-width="3.4"><path d="M5 32 Q11 27 17 32 Q23 37 29 32 Q35 27 43 32"/><path d="M5 41 Q11 36 17 41 Q23 46 29 41 Q35 36 43 41" opacity=".7"/><path d="M24 24 V5 M16 13 L24 5 L32 13"/></g>`,
  heavyWater: `<path ${F} d="M24 4 C18 14 11 20 11 29 a13 13 0 0 0 26 0 C37 20 30 14 24 4Z"/><g fill="none" stroke="#3a0610" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M24 20 V34 M18 28 L24 34 L30 28"/></g>`,
  training: `<g ${S} stroke-width="3.2"><circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="10"/></g><circle cx="24" cy="24" r="4" ${F}/>`,
  bloodFrenzy: `<path ${F} d="M24 7 C18 17 12 23 12 30 a12 12 0 0 0 24 0 C36 23 30 17 24 7Z"/><g ${S} stroke-width="3"><path d="M6 12 L11 17 M42 12 L37 17 M4 26 H10 M44 26 H38"/></g>`,
  depth: `<path ${F} d="M24 44 L6 20 L14 6 H34 L42 20Z"/><g fill="none" stroke="#3a0610" stroke-width="2.6" stroke-linejoin="round"><path d="M6 20 H42 M14 6 L19 20 L24 44 L29 20 L34 6"/></g>`,
};

export const GLYPH = {
  moon: `<path ${F} d="M30 5 A19 19 0 1 0 43 35 A15 15 0 1 1 30 5Z"/>`,
  badge: `<path ${F} d="M24 3 L41 10 V24 Q41 37 24 45 Q7 37 7 24 V10Z" opacity=".3"/><path ${F} d="M28 12 A12 12 0 1 0 36 31 A9.5 9.5 0 1 1 28 12Z"/>`,
  check: `<g ${S} stroke-width="5"><path d="M10 25 L20 34 L38 14"/></g>`,
  hourglass: `<path ${F} d="M12 4 H36 V8 H34 Q34 18 26 24 Q34 30 34 40 H36 V44 H12 V40 H14 Q14 30 22 24 Q14 18 14 8 H12Z"/><path fill="#3a0610" d="M18 9 H30 Q30 16 24 21 Q18 16 18 9Z M17 40 Q18 33 24 30 Q30 33 31 40Z" opacity=".55"/>`,
  swords: `<g ${S} stroke-width="4"><path d="M10 38 L32 12 L39 9 L36 16 L14 42"/><path d="M38 38 L16 12 L9 9 L12 16 L34 42"/><path d="M7 33 L15 41 M41 33 L33 41" stroke-width="3.4"/></g>`,
  chest: `<path ${F} d="M6 21 Q6 9 24 9 Q42 9 42 21Z"/><path ${F} d="M6 24 H42 V40 Q42 42 40 42 H8 Q6 42 6 40Z"/><path fill="#3a0610" d="M20 21 H28 V31 H20Z M6 22 H42 V24 H6Z" opacity=".8"/>`,
  gift: `<path ${F} d="M7 18 H41 V26 H7Z M9 28 H39 V42 H9Z"/><path fill="#3a0610" d="M22 18 H26 V42 H22Z" opacity=".75"/><g ${S} stroke-width="3"><path d="M24 17 Q16 4 11 11 Q9 16 24 17 Q32 4 37 11 Q39 16 24 17"/></g>`,
  depth: `<path ${F} d="M24 44 L6 20 L14 6 H34 L42 20Z"/><g fill="none" stroke="#3a0610" stroke-width="2.6" stroke-linejoin="round"><path d="M6 20 H42 M14 6 L19 20 L24 44 L29 20 L34 6"/></g>`,
  skull: `<path ${F} fill-rule="evenodd" d="M24 5 C34 5 41 12 41 22 C41 28 38 32 34 34 V42 H14 V34 C10 32 7 28 7 22 C7 12 14 5 24 5Z M13 22 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0Z M25 22 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0Z M21 33 L24 28 L27 33Z"/>`,
} as const;

function gearPath(): string {
  const pts: string[] = [];
  const n = 8;
  for (let i = 0; i < n * 4; i++) {
    const a = ((i + 0.5) / (n * 4)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 4 < 2 ? 21 : 15.5;
    pts.push(`${(24 + Math.cos(a) * r).toFixed(1)} ${(24 + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join(" L")}Z M30.5 24 A6.5 6.5 0 1 0 17.5 24 A6.5 6.5 0 1 0 30.5 24Z`;
}

export const MENU_GLYPHS = {
  equip: `<path ${F} d="M24 4 L40 10 V22 Q40 36 24 44 Q8 36 8 22 V10Z"/><path fill="#3a0610" d="M27.5 13 A10 10 0 1 0 33.5 30 A8 8 0 1 1 27.5 13Z"/>`,
  sigil: `<g ${S} stroke-width="3"><circle cx="24" cy="24" r="17"/><path d="M24 2 V8 M24 40 V46 M2 24 H8 M40 24 H46" stroke-width="3.4"/></g><path ${F} d="M27 13 A11 11 0 1 0 34.5 31 A8.6 8.6 0 1 1 27 13Z"/>`,
  chest: GLYPH.chest,
  codex: `<path ${F} d="M5 9 Q14 6 23 11 V42 Q14 37 5 40Z M43 9 Q34 6 25 11 V42 Q34 37 43 40Z"/><path fill="#3a0610" d="M35 15 A6.5 6.5 0 1 0 38.5 27 A5 5 0 1 1 35 15Z M9 16 Q14 15 19 17 V19 Q14 17 9 18Z M9 23 Q14 22 19 24 V26 Q14 24 9 25Z" opacity=".85"/>`,
  settings: `<path ${F} fill-rule="evenodd" d="${gearPath()}"/>`,
  coop: `<circle cx="16" cy="13" r="6" ${F}/><circle cx="33" cy="13" r="6" ${F}/><path ${F} d="M5 40 Q5 23 16 23 Q22 23 25 28 Q22 33 22 40Z M43 40 Q43 23 33 23 Q26 23 24.5 31 Q26 35 26 40Z"/>`,
  gold: `<circle cx="24" cy="24" r="18" ${F}/><circle cx="24" cy="24" r="13" fill="none" stroke="#5a3a0a" stroke-width="2"/><rect x="19.5" y="19.5" width="9" height="9" rx="1.5" fill="#5a3a0a"/>`,
  crystal: `<path ${F} d="M24 3 L39 17 L24 45 L9 17Z"/><g fill="none" stroke="#0c3a52" stroke-width="2.2" stroke-linejoin="round"><path d="M9 17 H39 M24 3 L18.5 17 L24 45 L29.5 17Z"/></g>`,
  shard: `<path ${F} d="M27 4 A20 20 0 1 0 44 30 L33 27 L36 20 L28 19 L31 11Z"/><path fill="#5c0914" d="M22 14 L18 24 L23 33 L19 24Z" opacity=".7"/>`,
} as const;

export function traitGlyph(id: string): string {
  return TRAIT_GLYPHS[id] ?? `<path ${F} d="M30 5 A19 19 0 1 0 43 35 A15 15 0 1 1 30 5Z"/>`;
}

const REWARD_GLYPHS: Record<string, string> = {
  vitality: `<path ${F} d="M24 7 C18 17 12 23 12 30 a12 12 0 0 0 24 0 C36 23 30 17 24 7Z"/>`,
  edge: `<g ${S} stroke-width="3.2"><path d="M13 35 L33 11 L38 10 L37 15 L15 37Z"/><path d="M10 34 l4 4 M8 40 l4 -4"/></g>`,
  keenEye: `<g ${S} stroke-width="3"><path d="M5 24 Q24 7 43 24 Q24 41 5 24Z"/></g><circle cx="24" cy="24" r="6" ${F}/>`,
  cruelty: `<g ${S} stroke-width="3.4"><path d="M13 9 Q18 24 14 39 M24 7 Q29 23 25 41 M35 9 Q38 22 35 37"/></g>`,
  swiftness: `<g ${S} stroke-width="3.4"><path d="M10 12 L22 24 L10 36 M24 12 L36 24 L24 36"/></g>`,
  fleetFoot: `<g ${S} stroke-width="3"><path d="M8 16 H30 Q38 16 38 22 Q38 27 32 26 M6 25 H26 M10 34 H34 Q40 34 40 39"/></g>`,
  bloodthirst: `<path ${F} d="M24 7 C18 17 12 23 12 30 a12 12 0 0 0 24 0 C36 23 30 17 24 7Z" opacity=".35"/>
    <g ${S} stroke-width="3"><path d="M17 26 L21 34 L24 27 L27 34 L31 26"/></g>`,
  moonHunger: `<path ${F} d="M30 7 A17 17 0 1 0 41 33 A14 14 0 1 1 30 7Z"/>`,
  ironSkin: `<g ${S} stroke-width="3.2"><path d="M24 6 L39 12 Q39 32 24 42 Q9 32 9 12Z"/><path d="M24 14 V34 M16 22 H32" opacity=".6"/></g>`,
  mend: `<g ${S} stroke-width="4"><path d="M24 11 V37 M11 24 H37"/></g>`,
  crescentSplit: `<g ${F}><path d="M8 10 Q22 13 22 24 Q22 35 8 38 Q16 32 16 24 Q16 16 8 10Z" opacity=".55"/>
    <path d="M20 6 Q38 10 38 24 Q38 38 20 42 Q31 34 31 24 Q31 14 20 6Z"/></g>`,
  afterimage: `<g ${S} stroke-width="3"><circle cx="30" cy="13" r="4" ${F}/><path d="M30 18 L27 30 L32 40 M27 30 L21 34"/>
    <path d="M16 13 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M16 18 L13 30 L18 40" stroke-dasharray="2.5 3" opacity=".6"/></g>`,
  shadowStep: `<g ${S} stroke-width="3.2"><path d="M26 12 L38 24 L26 36"/><path d="M16 12 L28 24 L16 36" opacity=".65"/><path d="M6 12 L18 24 L6 36" opacity=".35"/></g>`,
  pursuitChain: `<g ${S} stroke-width="3"><rect x="5" y="17" width="20" height="13" rx="6.5" transform="rotate(-25 15 24)"/>
    <rect x="23" y="17" width="20" height="13" rx="6.5" transform="rotate(-25 33 24)"/></g>`,
  whirlStorm: `<g ${S} stroke-width="3"><path d="M24 24 m0 -3 a3 3 0 1 1 -3 3 a7 7 0 0 1 7 -7 a10 10 0 0 1 10 10 a14 14 0 0 1 -14 14 a17 17 0 0 1 -17 -17"/></g>`,
  executioner: `<g ${S} stroke-width="3"><circle cx="24" cy="24" r="13"/><path d="M24 5 V15 M24 33 V43 M5 24 H15 M33 24 H43"/></g><circle cx="24" cy="24" r="3.5" ${F}/>`,
  backstabber: `<g ${S} stroke-width="3.2"><path d="M24 6 L29 30 L24 35 L19 30Z"/><path d="M15 31 H33 M24 35 V42"/></g>`,
  finisherWave: `<g ${S} stroke-width="3.2"><path d="M8 34 Q24 6 40 34"/><path d="M14 38 Q24 20 34 38" opacity=".6"/></g>`,
  longEclipse: `<circle cx="24" cy="24" r="15" ${F} opacity=".9"/><circle cx="29" cy="21" r="13" fill="#0b0d14"/>
    <g ${S} stroke-width="2"><circle cx="24" cy="24" r="20" stroke-dasharray="3 4"/></g>`,
  orb_fire: `<path ${F} d="M24 6 C26 14 34 17 34 28 a10 10 0 0 1 -20 0 C14 22 18 19 19 14 C21 19 23 20 24 21 C26 16 25 11 24 6Z"/>`,
  orb_ice: `<g ${S} stroke-width="3"><path d="M24 6 V42 M8.4 15 L39.6 33 M8.4 33 L39.6 15"/><path d="M19 9 L24 13 L29 9 M19 39 L24 35 L29 39" stroke-width="2.4"/></g>`,
  orb_lightning: `<path ${F} d="M27 5 L12 27 H22 L19 43 L36 19 H26Z"/>`,
  orb_poison: `<path ${F} d="M24 9 C19 18 15 23 15 29 a9 9 0 0 0 18 0 C33 23 29 18 24 9Z"/>
    <g ${S} stroke-width="2.4"><circle cx="37" cy="12" r="3"/><circle cx="11" cy="16" r="2.2"/></g>`,
  orb_shadow: `<circle cx="24" cy="24" r="11" ${F}/><g ${S} stroke-width="2.6"><circle cx="24" cy="24" r="17" stroke-dasharray="5 4"/></g>`,
  bloodRage: `<path ${F} d="M24 7 C18 17 12 23 12 30 a12 12 0 0 0 24 0 C36 23 30 17 24 7Z" opacity=".35"/>
    <g ${S} stroke-width="3.2"><path d="M12 30 H36" opacity=".6"/><path d="M18 22 L24 16 L30 22 M18 30 L24 24 L30 30"/></g>`,
  firstStrike: `<g ${S} stroke-width="3.2"><path d="M8 40 L30 18"/><path d="M26 10 L38 10 L38 22"/><path d="M12 30 L18 36"/></g><circle cx="38" cy="10" r="3" ${F}/>`,
  reaper: `<g ${S} stroke-width="3.2"><path d="M14 42 L30 8"/><path d="M26 10 Q40 10 42 24 Q34 16 24 18"/></g>`,
  giantSlayer: `<g ${S} stroke-width="3"><path d="M8 30 L14 14 L20 24 L24 10 L28 24 L34 14 L40 30Z"/><path d="M8 36 H40"/></g>`,
  comboKeep: `<g ${S} stroke-width="3"><circle cx="24" cy="26" r="15"/><path d="M24 18 V26 L30 30"/><path d="M12 10 L18 6 M36 10 L30 6"/></g>`,
  thorns: `<g ${S} stroke-width="3"><path d="M24 6 L37 12 Q37 30 24 40 Q11 30 11 12Z"/><path d="M6 20 L11 22 M42 20 L37 22 M8 32 L14 30 M40 32 L34 30 M24 40 V46"/></g>`,
  breath: `<g ${S} stroke-width="3"><path d="M8 16 Q20 10 30 16 Q38 20 40 14 M8 26 Q20 20 30 26 Q38 30 42 24 M10 36 Q20 30 28 36"/></g>`,
  critHeal: `<g ${S} stroke-width="3"><path d="M5 22 Q24 6 43 22 Q24 38 5 22Z"/><path d="M24 31 V43 M18 37 H30"/></g><circle cx="24" cy="22" r="5" ${F}/>`,
  moonTide: `<path ${F} d="M28 6 A15 15 0 1 0 38 30 A12 12 0 1 1 28 6Z" opacity=".85"/><g ${S} stroke-width="2.6"><path d="M6 40 Q12 36 18 40 Q24 44 30 40 Q36 36 42 40"/></g>`,
  frostEdge: `<g ${S} stroke-width="3"><path d="M12 36 L32 12 L37 11 L36 16 L14 38Z"/><path d="M34 26 V42 M27 30 L41 38 M27 38 L41 30" stroke-width="2.4"/></g>`,
  venomEdge: `<g ${S} stroke-width="3"><path d="M12 36 L32 12 L37 11 L36 16 L14 38Z"/></g><path ${F} d="M34 26 C31 31 29 34 29 37 a5 5 0 0 0 10 0 C39 34 37 31 34 26Z"/>`,
  moonSeal: `<g ${S} stroke-width="3"><circle cx="24" cy="24" r="16"/></g><path ${F} d="M27 13 A11 11 0 1 0 34 30 A9 9 0 1 1 27 13Z"/>`,
  bloodBurst: `<circle cx="24" cy="24" r="7" ${F}/><g ${S} stroke-width="3"><path d="M24 4 V12 M24 36 V44 M4 24 H12 M36 24 H44 M10 10 L15 15 M38 10 L33 15 M10 38 L15 33 M38 38 L33 33"/></g>`,
  frostfire: `<path ${F} d="M18 8 C20 15 27 18 27 27 a9 9 0 0 1 -18 0 C9 22 13 19 14 15 C16 19 17 20 18 21Z"/>
    <g ${S} stroke-width="2.6"><path d="M34 18 V44 M23 25 L45 37 M23 37 L45 25"/></g>`,
  venomShade: `<path ${F} d="M18 10 C14 18 10 22 10 27 a8 8 0 0 0 16 0 C26 22 22 18 18 10Z"/><circle cx="33" cy="28" r="7" ${F} opacity=".7"/>
    <g ${S} stroke-width="2.4"><circle cx="33" cy="28" r="12" stroke-dasharray="4 3"/></g>`,
  bloodFeast: `<path ${F} d="M30 6 A16 16 0 1 0 41 32 A13 13 0 1 1 30 6Z" opacity=".55"/>
    <path ${F} d="M22 18 C19 24 16 27 16 31 a6 6 0 0 0 12 0 C28 27 25 24 22 18Z"/>`,
  phantomKill: `<g ${S} stroke-width="3"><circle cx="31" cy="12" r="4" ${F}/><path d="M31 17 L28 29 L33 39"/>
    <path d="M14 14 L18 34 L14 38 L10 34Z" stroke-dasharray="2.5 2.5" opacity=".75"/></g>`,
  stormChain: `<g ${S} stroke-width="2.8"><path d="M4 24 Q16 12 28 24 Q16 36 4 24Z"/></g><circle cx="16" cy="24" r="4" ${F}/>
    <path ${F} d="M36 6 L27 22 H33 L30 40 L42 18 H36Z"/>`,
  deathMark: `<g ${S} stroke-width="3"><circle cx="24" cy="24" r="15"/><path d="M24 4 V12 M24 36 V44 M4 24 H12 M36 24 H44"/></g>
    <path ${F} d="M18 18 h12 v4 q0 4 -3 5 v3 h-6 v-3 q-3 -1 -3 -5Z"/>`,
  ironThorns: `<g ${S} stroke-width="3.2"><path d="M24 6 L37 12 Q37 30 24 40 Q11 30 11 12Z"/><path d="M24 14 V32 M16 22 H32" opacity=".6"/>
    <path d="M4 18 L11 21 M44 18 L37 21 M6 32 L13 29 M42 32 L35 29"/></g>`,
};

const CATEGORY_GLYPH: Record<string, string> = {
  variant: REWARD_GLYPHS.crescentSplit!,
  orb: `<circle cx="24" cy="24" r="10" ${F}/>`,
  stat: REWARD_GLYPHS.vitality!,
  combo: `<g ${S} stroke-width="3"><circle cx="17" cy="24" r="10"/><circle cx="31" cy="24" r="10"/></g>`,
};

export function rewardIconSvg(id: string, category = "stat"): string {
  const inner = REWARD_GLYPHS[id] ?? CATEGORY_GLYPH[category] ?? CATEGORY_GLYPH.stat!;
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
}

export const CRESCENT_SVG = `<svg viewBox="0 0 48 48" class="nst-star-svg" aria-hidden="true">
  <path d="M30 5 A19 19 0 1 0 43 35 A15 15 0 1 1 30 5Z"/></svg>`;

export const CLOCK_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true"><g ${S} stroke-width="4">
  <circle cx="24" cy="27" r="16"/><path d="M24 18 V27 L31 31"/><path d="M19 5 H29 M24 5 V11 M37 12 L40 9"/></g></svg>`;

export const ROOM_MARKS: Record<string, string> = {
  elite: `<svg viewBox="0 0 48 48" aria-hidden="true"><g ${S} stroke-width="4.5">
    <path d="M41 7 L17 31 M10 26 L22 38 M15 33 L8 40"/><path d="M7 7 L31 31 M26 38 L38 26 M33 33 L40 40"/></g></svg>`,
  boss: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path ${F} d="M13 21 C7 17 4 11 5 3 C9 10 13 12 19 13Z M35 21 C41 17 44 11 43 3 C39 10 35 12 29 13Z"/>
    <path ${F} fill-rule="evenodd" d="M24 11 C32 11 38 17 38 25 C38 30 36 33 33 35 V43 H15 V35 C12 33 10 30 10 25 C10 17 16 11 24 11Z
      M14 25 a4.5 4.5 0 1 0 9 0 a4.5 4.5 0 1 0 -9 0Z M25 25 a4.5 4.5 0 1 0 9 0 a4.5 4.5 0 1 0 -9 0Z M21.5 35 L24 30 L26.5 35Z"/></svg>`,
};

export const MOON_RING_SVG = `<svg viewBox="0 0 100 100" class="nst-moon">
  <circle cx="50" cy="50" r="47" class="nst-moon-track"/>
  <circle cx="50" cy="50" r="47" class="nst-moon-ring" pathLength="100" transform="rotate(-90 50 50)"/>
</svg>`;
