export type CampHotkeyScreen = "stages" | "equip" | "sigil" | "chest" | "codex";

export const CAMP_HOTKEYS: Readonly<Partial<Record<CampHotkeyScreen | "settings" | "coop", { code: string; label: string }>>> = {
  equip: { code: "KeyC", label: "C" },
  sigil: { code: "KeyN", label: "N" },
  chest: { code: "KeyB", label: "B" },
  codex: { code: "KeyJ", label: "J" },
  stages: { code: "KeyF", label: "F" },
};

export const CAMP_HOTKEY_ROWS: readonly (readonly [CampHotkeyScreen, string])[] = [
  ["equip", "camp.equip"],
  ["sigil", "camp.sigil"],
  ["chest", "camp.chest"],
  ["codex", "camp.codex"],
  ["stages", "camp.sortie"],
];