import { decodeSignal, encodeSignal } from "./sdpCodec";
import type { GuestAnswer, HostInvite, PeerLink } from "./types";

const GATHER_TIMEOUT_MS = 3000;
const HOST_OPEN_TIMEOUT_MS = 15000;
export const GUEST_OPEN_TIMEOUT_MS = 60000;
const DISCONNECT_GRACE_MS = 4000;
const CHANNEL_LABEL = "nst";

function err(key: string): Error {
  return new Error(key);
}

function waitForGathering(pc: RTCPeerConnection, timeoutMs = GATHER_TIMEOUT_MS): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer);
      pc.removeEventListener("icegatheringstatechange", onState);
      pc.removeEventListener("icecandidate", onCandidate);
      resolve();
    };
    const onState = (): void => {
      if (pc.iceGatheringState === "complete") done();
    };
    const onCandidate = (e: RTCPeerConnectionIceEvent): void => {
      if (!e.candidate) done();
    };
    const timer = setTimeout(done, timeoutMs);
    pc.addEventListener("icegatheringstatechange", onState);
    pc.addEventListener("icecandidate", onCandidate);
  });
}

function safeCall(fn: () => void): void {
  try {
    fn();
  } catch (e) {
    console.error(e);
  }
}

class DataChannelLink implements PeerLink {
  private readonly pc: RTCPeerConnection;
  private readonly dc: RTCDataChannel;
  private readonly messageFns = new Set<(data: string) => void>();
  private readonly closeFns = new Set<() => void>();
  private closed = false;
  private graceTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(pc: RTCPeerConnection, dc: RTCDataChannel) {
    this.pc = pc;
    this.dc = dc;
    dc.onmessage = (e: MessageEvent) => {
      if (this.closed || typeof e.data !== "string") return;
      for (const fn of [...this.messageFns]) safeCall(() => fn(e.data as string));
    };
    dc.onclose = () => this.shutdown();
    dc.onerror = () => {
      if (dc.readyState !== "open") this.shutdown();
    };
    const onState = (): void => this.checkState();
    pc.addEventListener("connectionstatechange", onState);
    pc.addEventListener("iceconnectionstatechange", onState);
    this.checkState();
  }

  get open(): boolean {
    return !this.closed && this.dc.readyState === "open";
  }

  get bufferedAmount(): number {
    return this.closed ? 0 : this.dc.bufferedAmount;
  }

  send(data: string): void {
    if (!this.open) return;
    try {
      this.dc.send(data);
    } catch {
    }
  }

  onMessage(fn: (data: string) => void): () => void {
    this.messageFns.add(fn);
    return () => this.messageFns.delete(fn);
  }

  onClose(fn: () => void): () => void {
    if (this.closed) {
      let active = true;
      queueMicrotask(() => {
        if (active) safeCall(fn);
      });
      return () => {
        active = false;
      };
    }
    this.closeFns.add(fn);
    return () => this.closeFns.delete(fn);
  }

  close(): void {
    this.shutdown();
  }

  private checkState(): void {
    if (this.closed) return;
    const s: string = this.pc.connectionState ?? this.pc.iceConnectionState;
    const ice = this.pc.iceConnectionState;
    if (s === "failed" || s === "closed" || ice === "failed" || ice === "closed") {
      this.shutdown();
      return;
    }
    if (s === "disconnected" || ice === "disconnected") {
      this.graceTimer ??= setTimeout(() => this.shutdown(), DISCONNECT_GRACE_MS);
    } else if (this.graceTimer) {
      clearTimeout(this.graceTimer);
      this.graceTimer = null;
    }
  }

  private shutdown(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.graceTimer) clearTimeout(this.graceTimer);
    this.graceTimer = null;
    this.dc.onmessage = null;
    this.dc.onclose = null;
    this.dc.onerror = null;
    safeCall(() => this.dc.close());
    safeCall(() => this.pc.close());
    const fns = [...this.closeFns];
    this.closeFns.clear();
    this.messageFns.clear();
    for (const fn of fns) safeCall(fn);
  }
}

function waitForOpen(
  pc: RTCPeerConnection,
  getChannel: (cb: (dc: RTCDataChannel) => void) => void,
  timeoutMs: number,
): { promise: Promise<PeerLink>; cancel: () => void; settled: () => boolean } {
  let settledFlag = false;
  let rejectFn: (e: Error) => void = () => {};
  const promise = new Promise<PeerLink>((resolve, reject) => {
    const cleanup = (): void => {
      settledFlag = true;
      clearTimeout(timer);
      pc.removeEventListener("connectionstatechange", onState);
    };
    const fail = (e: Error): void => {
      if (settledFlag) return;
      cleanup();
      safeCall(() => pc.close());
      reject(e);
    };
    rejectFn = fail;
    const onState = (): void => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") fail(err("coop.err.timeout"));
    };
    const timer = setTimeout(() => fail(err("coop.err.timeout")), timeoutMs);
    pc.addEventListener("connectionstatechange", onState);
    getChannel((dc) => {
      const ready = (): void => {
        if (settledFlag) return;
        cleanup();
        resolve(new DataChannelLink(pc, dc));
      };
      if (dc.readyState === "open") ready();
      else dc.addEventListener("open", ready, { once: true });
    });
  });
  promise.catch(() => {});
  return { promise, cancel: () => rejectFn(err("coop.err.cancelled")), settled: () => settledFlag };
}

function newPeerConnection(): RTCPeerConnection {
  if (typeof RTCPeerConnection === "undefined") throw err("coop.err.unavailable");
  return new RTCPeerConnection({ iceServers: [] });
}

export async function createHostInvite(): Promise<HostInvite> {
  const pc = newPeerConnection();
  try {
    const dc = pc.createDataChannel(CHANNEL_LABEL, { ordered: true });
    await pc.setLocalDescription(await pc.createOffer());
    await waitForGathering(pc);
    const sdp = pc.localDescription?.sdp;
    if (!sdp) throw err("coop.err.badSdp");
    const code = encodeSignal(sdp, "offer");

    let pending: ReturnType<typeof waitForOpen> | null = null;
    let applying = false;
    let cancelled = false;
    return {
      code,
      async accept(answerCode: string): Promise<PeerLink> {
        if (cancelled) throw err("coop.err.cancelled");
        if (pending) return pending.promise;
        if (applying) throw err("coop.err.busy");
        const decoded = decodeSignal(answerCode);
        if (decoded.type !== "answer") throw err("coop.err.wrongCode");
        applying = true;
        try {
          await pc.setRemoteDescription({ type: "answer", sdp: decoded.sdp });
        } catch {
          throw err(cancelled ? "coop.err.cancelled" : "coop.err.badCode");
        } finally {
          applying = false;
        }
        if (cancelled) throw err("coop.err.cancelled");
        pending = waitForOpen(pc, (cb) => cb(dc), HOST_OPEN_TIMEOUT_MS);
        return pending.promise;
      },
      cancel(): void {
        if (pending?.settled() && !cancelled) return;
        cancelled = true;
        pending?.cancel();
        safeCall(() => pc.close());
      },
    };
  } catch (e) {
    safeCall(() => pc.close());
    throw e;
  }
}

export async function answerInvite(offerCode: string): Promise<GuestAnswer> {
  const decoded = decodeSignal(offerCode);
  if (decoded.type !== "offer") throw err("coop.err.wrongCode");
  const pc = newPeerConnection();
  let channel: RTCDataChannel | null = null;
  let onChannel: ((dc: RTCDataChannel) => void) | null = null;
  pc.ondatachannel = (e) => {
    if (channel || e.channel.label !== CHANNEL_LABEL) return;
    channel = e.channel;
    onChannel?.(e.channel);
  };
  try {
    try {
      await pc.setRemoteDescription({ type: "offer", sdp: decoded.sdp });
    } catch {
      throw err("coop.err.badCode");
    }
    await pc.setLocalDescription(await pc.createAnswer());
    await waitForGathering(pc);
    const sdp = pc.localDescription?.sdp;
    if (!sdp) throw err("coop.err.badSdp");
    const code = encodeSignal(sdp, "answer");
    const pending = waitForOpen(
      pc,
      (cb) => {
        if (channel) cb(channel);
        else onChannel = cb;
      },
      GUEST_OPEN_TIMEOUT_MS,
    );
    return {
      code,
      link: pending.promise,
      cancel(): void {
        if (pending.settled()) return;
        pending.cancel();
      },
    };
  } catch (e) {
    safeCall(() => pc.close());
    throw e;
  }
}

class LoopbackLink implements PeerLink {
  peer: LoopbackLink | null = null;
  private readonly messageFns = new Set<(data: string) => void>();
  private readonly closeFns = new Set<() => void>();
  private closed = false;
  private notified = false;
  private pendingChars = 0;
  private readonly queue: { push(job: () => void): void };

  constructor(queue: { push(job: () => void): void }) {
    this.queue = queue;
  }

  get open(): boolean {
    return !this.closed;
  }

  get bufferedAmount(): number {
    return this.pendingChars;
  }

  send(data: string): void {
    const peer = this.peer;
    if (this.closed || !peer) return;
    this.pendingChars += data.length;
    this.queue.push(() => {
      this.pendingChars -= data.length;
      for (const fn of [...peer.messageFns]) safeCall(() => fn(data));
    });
  }

  onMessage(fn: (data: string) => void): () => void {
    this.messageFns.add(fn);
    return () => this.messageFns.delete(fn);
  }

  onClose(fn: () => void): () => void {
    if (this.notified) {
      let active = true;
      queueMicrotask(() => {
        if (active) safeCall(fn);
      });
      return () => {
        active = false;
      };
    }
    this.closeFns.add(fn);
    return () => this.closeFns.delete(fn);
  }

  close(): void {
    if (this.closed) return;
    const both = [this, this.peer].filter((l): l is LoopbackLink => l !== null);
    for (const l of both) l.closed = true;
    this.queue.push(() => {
      for (const l of both) l.notifyClose();
    });
  }

  private notifyClose(): void {
    if (this.notified) return;
    this.notified = true;
    const fns = [...this.closeFns];
    this.closeFns.clear();
    this.messageFns.clear();
    for (const fn of fns) safeCall(fn);
  }
}

export function createLoopbackPair(): [PeerLink, PeerLink] {
  const jobs: (() => void)[] = [];
  let scheduled = false;
  const queue = {
    push(job: () => void): void {
      jobs.push(job);
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        scheduled = false;
        const batch = jobs.splice(0);
        for (const j of batch) j();
      }, 0);
    },
  };
  const a = new LoopbackLink(queue);
  const b = new LoopbackLink(queue);
  a.peer = b;
  b.peer = a;
  return [a, b];
}
