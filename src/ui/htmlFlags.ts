const screens = new Set<object>();

export function htmlFlag(name: string, on: boolean): void {
  if (typeof document === "undefined") return;
  const cls = document.documentElement.classList;
  if (cls.contains(name) !== on) cls.toggle(name, on);
}

export function flagScreen(token: object, on: boolean): void {
  if (on) screens.add(token);
  else screens.delete(token);
  htmlFlag("nst-screen-open", screens.size > 0);
}
