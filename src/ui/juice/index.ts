import "./juice.css";

export { AURA_HOST, auraHtml, hasAura } from "./aura";
export { JUICE_COLORS, fxGain, fxReveal, fxStamp, fxUnlock, fxUpgrade } from "./fx";
export type { UpgradeTier } from "./fx";
export { brushStrokeSvg, inkSplatSvg } from "./ink";
export {
  EASE_BACK,
  EASE_IN,
  EASE_OUT,
  Sequence,
  centerOf,
  countUp,
  flashScreen,
  floatText,
  flyTo,
  popIn,
  punch,
  reducedMotion,
  riseIn,
  shake,
  slam,
} from "./motion";
export { burst, burstAt, clearParticles, ring, ringAt } from "./particles";
export type { BurstOpts, ParticleKind, RingOpts } from "./particles";
