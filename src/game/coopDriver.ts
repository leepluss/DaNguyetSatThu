import { lookFromSave } from "../data/gearLook";
import { SIM_DT } from "../sim/core/constants";
import type { SimEventBus } from "../sim/core/events";
import type { InputCommand, PlayerId } from "../sim/core/input";
import type { World } from "../sim/core/world";
import type { MetaApi } from "../meta/types";
import { ClientSync } from "../net/clientSync";
import { packCommand } from "../net/protocol";
import type { SnapMsg, WireCommand } from "../net/protocol";
import { CoopSession } from "../net/session";
import type { AppMode } from "./context";

export interface CoopGameLink {
  readonly world: World;
  readonly bus: SimEventBus;
  readonly meta: MetaApi;
  readonly mode: AppMode;
  readonly started: boolean;
  prepareStage(stageId: string): Promise<void>;
  enterCamp(): void;
  enterMirror(stageId: string): void;
  flushEvents(): void;
  simulate(dtSeconds: number): void;
}

export class CoopDriver {
  readonly session: CoopSession;
  readonly mirror: ClientSync;
  mirroring = false;
  private readonly link: CoopGameLink;
  private readonly outbox: WireCommand[] = [];
  private lastHiddenAt = 0;
  private hiddenTimer = 0;
  private campPending = false;

  constructor(link: CoopGameLink) {
    this.link = link;
    this.mirror = new ClientSync(link.world, link.bus);
    this.session = new CoopSession({
      profile: () => ({ power: link.meta.power(), bonus: link.meta.bonus(), look: lookFromSave(link.meta.data) }),
      prepareStage: (stageId) => link.prepareStage(stageId),
      beginRun: (stageId) => {
        this.mirror.reset();
        this.mirroring = true;
        link.enterMirror(stageId);
      },
      applySnap: (msg: SnapMsg) => {
        if (this.mirroring) this.mirror.apply(msg);
      },
      hostCamp: () => {
        if (this.mirroring || link.mode === "run") this.backToCamp();
      },
      sessionEnded: () => {
        if (link.started) this.backToCamp();
      },
      peerLeft: (playerId: PlayerId) => {
        const w = link.world;
        if (link.mode === "run" && w.run.state.players[playerId]) {
          w.run.removePlayer(playerId);
          link.flushEvents();
        }
      },
      peerActivity: () => this.hiddenTick(),
    });
    let lastLocal = this.session.state.localPlayer;
    this.session.onChange(() => {
      const pid = this.session.state.localPlayer;
      if (pid === lastLocal) return;
      lastLocal = pid;
      if (link.started && link.mode === "camp") link.enterCamp();
    });
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  get localPlayer(): PlayerId {
    return this.session.state.localPlayer;
  }

  get isClient(): boolean {
    return this.session.state.role === "client";
  }

  get hosting(): boolean {
    return this.session.sync.streaming;
  }

  get active(): boolean {
    return this.session.state.status !== "idle";
  }

  queueCommands(cmd: InputCommand, steps: number): void {
    for (let i = 0; i < steps; i++) {
      const w = packCommand(cmd);
      if (i > 0) w[5] = 0;
      this.outbox.push(w);
    }
    this.session.sendCommands(this.outbox.splice(0));
  }

  private backToCamp(): void {
    if (this.campPending) return;
    this.campPending = true;
    this.mirroring = false;
    this.mirror.reset();
    try {
      this.link.enterCamp();
    } finally {
      this.campPending = false;
    }
  }

  onEnterCamp(midRunClient: boolean): void {
    if (this.campPending && !midRunClient) return;
    const s = this.session;
    if (s.state.role === "host" && (s.state.status === "inRun" || s.state.status === "starting")) s.hostCamp();
    else if (s.state.role === "client") {
      this.mirroring = false;
      this.mirror.reset();
      if (midRunClient) {
        this.campPending = true;
        try {
          s.leave();
        } finally {
          this.campPending = false;
        }
      } else s.clientCamp();
    }
  }

  private readonly onVisibility = (): void => {
    window.clearInterval(this.hiddenTimer);
    this.hiddenTimer = 0;
    if (document.hidden) {
      this.lastHiddenAt = performance.now();
      this.hiddenTimer = window.setInterval(() => this.hiddenTick(), 50);
    }
  };

  private hiddenTick(): void {
    if (!document.hidden || !this.hosting) return;
    const now = performance.now();
    const dt = (now - this.lastHiddenAt) / 1000;
    if (dt < SIM_DT) return;
    this.lastHiddenAt = now;
    this.link.simulate(Math.min(dt, 0.25));
  }

  dispose(): void {
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.clearInterval(this.hiddenTimer);
    this.session.dispose();
  }
}
