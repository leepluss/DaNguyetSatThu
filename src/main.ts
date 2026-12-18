import { Game } from "./game/game";
import { browserStorage, createMeta } from "./meta";
import { setupPwa } from "./pwa/guide";
import { initAutoUpdate } from "./pwa/update";

setupPwa();

const canvas = document.getElementById("game-canvas");
if (!(canvas instanceof HTMLCanvasElement)) throw new Error("Không tìm thấy #game-canvas");

const params = new URLSearchParams(location.search);
const seedParam = params.get("seed");
const seed = seedParam !== null && /^\d+$/.test(seedParam) ? Number(seedParam) : undefined;

const trial = params.has("trial");
const skipCamp = params.has("run");
const meta = await createMeta(browserStorage());
const game = new Game(canvas, seed === undefined ? { trial, meta, skipCamp } : { seed, trial, meta, skipCamp });
game.start();
canvas.focus();

initAutoUpdate({
  canApply: () => game.app.mode !== "run" && game.coop.session.state.status === "idle",
  onStateChange: (fn) => {
    const offMode = game.app.onMode(fn);
    const offCoop = game.coop.session.onChange(fn);
    return () => {
      offMode();
      offCoop();
    };
  },
});

const devTools = import.meta.env.DEV || params.has("debug") || params.has("tune");
if (devTools) {
  void import("./debug/devHandle").then((m) => m.exposeDevHandle(game));
}
let disposePanel = (): void => {};
if (devTools) {
  void import("./debug/tuningPanel").then((m) => {
    disposePanel = m.createTuningPanel(game);
  });
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposePanel();
    game.dispose();
  });
}
