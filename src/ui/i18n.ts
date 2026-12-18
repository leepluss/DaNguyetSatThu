export type Lang = "vi" | "en";

type Dict = Record<string, string>;

const tables: Record<Lang, Dict> = { vi: {}, en: {} };
const listeners = new Set<(lang: Lang) => void>();
let current: Lang = "vi";

export function registerStrings(lang: Lang, dict: Dict): void {
  Object.assign(tables[lang], dict);
}

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  document.documentElement.lang = lang;
  for (const fn of Array.from(listeners)) fn(lang);
}

export function onLangChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function fill(s: string, params?: Record<string, string | number>): string {
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

export function t(key: string, params?: Record<string, string | number>): string {
  const s = tables[current][key] ?? tables.vi[key] ?? key;
  return fill(s, params);
}

export function tData(kind: string, id: string, field: string, fallback: string): string {
  if (current === "vi") return fallback;
  return tables[current][`data.${kind}.${id}.${field}`] ?? fallback;
}
