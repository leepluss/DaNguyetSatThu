import { registerStrings } from "../i18n";
import { DATA_EN } from "./dataEn";
import { EN } from "./en";
import { EN4, VI4 } from "./phase4";
import { VI } from "./vi";

registerStrings("vi", VI);
registerStrings("en", EN);
registerStrings("en", DATA_EN);
registerStrings("vi", VI4);
registerStrings("en", EN4);

const content = import.meta.glob<Record<string, unknown>>("./contentEn.ts", { eager: true });
for (const mod of Object.values(content)) {
  for (const value of Object.values(mod)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const flat = Object.entries(value as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string");
    if (flat.length > 0) registerStrings("en", Object.fromEntries(flat));
  }
}
