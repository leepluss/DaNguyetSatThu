import type { Rarity } from "../../data/equipment";

export const AURA_HOST = "nst-aura-host";

function delayStyle(seed: number): string {
  const d = ((Math.abs(Math.round(seed)) * 0.618) % 1) * 3.4;
  return ` style="--jd:-${d.toFixed(2)}s"`;
}

export function auraHtml(rarity: Rarity, seed = 0): string {
  switch (rarity) {
    case "rare":
      return `<i class="nst-shine slow" aria-hidden="true"${delayStyle(seed)}></i>`;
    case "epic":
      return `<i class="nst-aura epic" aria-hidden="true"></i><i class="nst-shine" aria-hidden="true"${delayStyle(seed)}></i>`;
    case "legend":
      return `<i class="nst-aura legend" aria-hidden="true"><i class="nst-rays"></i></i><i class="nst-shine" aria-hidden="true"${delayStyle(seed)}></i>`;
    default:
      return "";
  }
}

export function hasAura(rarity: Rarity): boolean {
  return rarity === "rare" || rarity === "epic" || rarity === "legend";
}
