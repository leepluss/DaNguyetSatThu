import type { CoopApi, CoopState } from "./types";

const SOLO_STATE: CoopState = { role: "solo", status: "idle", localPlayer: 0, members: [] };

export function soloCoop(): CoopApi {
  let name = "";
  return {
    state: SOLO_STATE,
    onChange: () => () => {},
    onNotice: () => () => {},
    get name() {
      return name;
    },
    setName(n: string) {
      name = n;
    },
    createInvite: () => Promise.reject(new Error("coop.err.unavailable")),
    join: () => Promise.reject(new Error("coop.err.unavailable")),
    leave: () => {},
    kick: () => {},
  };
}
