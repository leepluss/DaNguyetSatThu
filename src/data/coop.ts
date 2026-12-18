export interface CoopTuning {
  reviveRadius: number;
  reviveSec: number;
  reviveDecayRate: number;
  reviveHpPct: number;
  reviveInvulnSec: number;
  roomClearReviveHpPct: number;
  enemyHpPerExtraPlayer: number;
  enemyDamagePerExtraPlayer: number;
}

export const COOP: CoopTuning = {
  reviveRadius: 1.8,
  reviveSec: 3,
  reviveDecayRate: 0.5,
  reviveHpPct: 0.35,
  reviveInvulnSec: 2,
  roomClearReviveHpPct: 0.25,
  enemyHpPerExtraPlayer: 0.6,
  enemyDamagePerExtraPlayer: 0.1,
};
