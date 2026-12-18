import type { PresentationContext } from "../game/context";
import type { EntityId } from "../sim/core/entity";
import { t } from "./i18n";
import { escapeHtml } from "./runText";
import { enemyLabel, enemyTip } from "./storyText";

export interface FellBy {
  archetype: string;
  trap: boolean;
}

export function fellCauseHtml(f: FellBy | null): string {
  if (!f) return "";
  if (f.trap) return t("result.fellTrap");
  return f.archetype ? t("result.fellTo", { name: escapeHtml(enemyLabel(f.archetype)) }) : "";
}

export function fellTip(f: FellBy | null): string {
  return f?.archetype ? enemyTip(f.archetype) : "";
}

export function fellHtml(f: FellBy | null): string {
  const cause = fellCauseHtml(f);
  if (!cause) return "";
  const tip = fellTip(f);
  return `<div class="nst-fell"><div class="nst-fell-cause">${cause}</div>${
    tip ? `<p class="nst-fell-tip"><b>${t("result.tip")}</b>${escapeHtml(tip)}</p>` : ""
  }</div>`;
}

export class LastHit {
  archetype = "";
  fromStage = false;
  private readonly kinds = new Map<EntityId, string>();
  private readonly offs: Array<() => void>;

  constructor(ctx: PresentationContext) {
    const kindOf = (id: EntityId): string => {
      const e = ctx.sim.getEntity(id);
      if (e?.kind === "enemy") {
        this.kinds.set(id, e.archetype);
        return e.archetype;
      }
      return this.kinds.get(id) ?? "";
    };
    this.offs = [
      ctx.bus.on("spawn", (e) => {
        if (e.kind === "enemy") kindOf(e.id);
      }),
      ctx.bus.on("hit", (e) => {
        if (e.damage <= 0) return;
        const me = ctx.sim.getPlayerEntity(ctx.localPlayer);
        if (!me || e.targetId !== me.id) return;
        this.fromStage = e.sourceId === 0;
        this.archetype = this.fromStage ? "" : kindOf(e.sourceId);
      }),
      ctx.bus.on("runStart", () => this.reset()),
    ];
  }

  snapshot(): FellBy {
    return { archetype: this.archetype, trap: this.fromStage };
  }

  reset(): void {
    this.archetype = "";
    this.fromStage = false;
    this.kinds.clear();
  }

  dispose(): void {
    for (const off of this.offs) off();
  }
}
