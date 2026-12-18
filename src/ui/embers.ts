import "./embers.css";

const EMBERS = 26;
const SMOKE = 3;

export function emberLayerHtml(count = EMBERS): string {
  let html = `<div class="nst-embers" aria-hidden="true">`;
  for (let i = 0; i < SMOKE; i++) {
    const x = 8 + i * 34 + Math.random() * 12;
    html += `<b style="--x:${x.toFixed(1)}%;--s:${(0.8 + Math.random() * 0.6).toFixed(2)};--t:${(16 + Math.random() * 10).toFixed(1)}s;--dl:${(-Math.random() * 20).toFixed(1)}s"></b>`;
  }
  for (let i = 0; i < count; i++) {
    const x = Math.random() * 100;
    const size = 3 + Math.random() * 4.5;
    const dur = 7 + Math.random() * 9;
    const drift = (Math.random() * 2 - 1) * 70;
    const hue = Math.random() < 0.3 ? "#ffb35a" : Math.random() < 0.5 ? "#ff6a3a" : "#ff3a3a";
    html += `<i style="--x:${x.toFixed(1)}%;--z:${size.toFixed(1)}px;--t:${dur.toFixed(1)}s;--dl:${(-Math.random() * dur).toFixed(1)}s;--dx:${drift.toFixed(0)}px;--c:${hue}"></i>`;
  }
  return `${html}</div>`;
}
