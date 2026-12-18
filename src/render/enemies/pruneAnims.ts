import type { AnimationGroup, TargetedAnimation } from "@babylonjs/core/Animations/animationGroup";

const EPS = 1e-5;

type AnimValue = number | { asArray(): number[]; clone(): unknown };

function sameValue(a: AnimValue, b: AnimValue): boolean {
  if (typeof a === "number" || typeof b === "number") return typeof a === "number" && typeof b === "number" && Math.abs(a - b) <= EPS;
  const x = a.asArray();
  const y = b.asArray();
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]! - y[i]!) > EPS) return false;
  return true;
}

function constantOf(ta: TargetedAnimation): AnimValue | null {
  const keys = ta.animation.getKeys();
  if (keys.length === 0) return null;
  const v0 = keys[0]!.value as AnimValue;
  if (v0 === null || v0 === undefined) return null;
  if (typeof v0 !== "number" && typeof (v0 as { asArray?: unknown }).asArray !== "function") return null;
  for (let i = 1; i < keys.length; i++) if (!sameValue(keys[i]!.value as AnimValue, v0)) return null;
  return v0;
}

interface Channel {
  target: Record<string, unknown>;
  prop: string;
  value: AnimValue | null;
  uses: { group: AnimationGroup; ta: TargetedAnimation }[];
}

export function pruneConstantChannels(groups: readonly AnimationGroup[]): number {
  const channels = new Map<unknown, Map<string, Channel>>();
  for (const group of groups) {
    for (const ta of group.targetedAnimations) {
      const prop = ta.animation.targetProperty;
      if (prop.includes(".")) continue;
      let byProp = channels.get(ta.target);
      if (!byProp) channels.set(ta.target, (byProp = new Map()));
      let ch = byProp.get(prop);
      const value = constantOf(ta);
      if (!ch) {
        byProp.set(prop, (ch = { target: ta.target as Record<string, unknown>, prop, value, uses: [] }));
      } else if (ch.value !== null && (value === null || !sameValue(ch.value, value))) {
        ch.value = null;
      }
      ch.uses.push({ group, ta });
    }
  }
  let removed = 0;
  for (const byProp of channels.values()) {
    for (const ch of byProp.values()) {
      if (ch.value === null) continue;
      if (new Set(ch.uses.map((u) => u.group)).size !== groups.length) continue;
      const v = ch.value;
      const cur = ch.target[ch.prop] as { copyFrom?(o: unknown): unknown } | number | null | undefined;
      if (typeof v === "number") ch.target[ch.prop] = v;
      else if (cur && typeof cur === "object" && typeof cur.copyFrom === "function") cur.copyFrom(v);
      else ch.target[ch.prop] = v.clone();
      for (const { group, ta } of ch.uses) {
        if (group.targetedAnimations.length <= 1) continue;
        group.removeTargetedAnimation(ta.animation);
        removed++;
      }
    }
  }
  return removed;
}
