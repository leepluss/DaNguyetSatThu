import "@fontsource-variable/shantell-sans/infm.css";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/latin-800.css";
import "@fontsource/be-vietnam-pro/vietnamese-800.css";
import "./typography.css";

export const HAND_FONT = `"Shantell Sans Variable", "Be Vietnam Pro", "Arial Black", sans-serif`;

if (typeof document !== "undefined" && document.fonts) {
  void document.fonts.load(`800 24px ${HAND_FONT}`, "0123456789").catch(() => {});
}
