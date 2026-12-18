import { canScan, startQrScan } from "../../net/qr";
import type { QrScanner } from "../../net/qr";
import { looksLikeCode } from "./util";

export interface ScanBox {
  readonly active: boolean;
  start(frame: HTMLElement, onCode: (code: string) => void): Promise<void>;
  stop(): void;
}

export { canScan };

export function createScanBox(onActive: (on: boolean) => void): ScanBox {
  let scanner: QrScanner | null = null;
  let active = false;
  let gen = 0;

  const setActive = (on: boolean): void => {
    if (on === active) return;
    active = on;
    onActive(on);
  };

  function stop(): void {
    gen++;
    if (scanner) {
      scanner.stop();
      scanner.video.remove();
      scanner = null;
    }
    setActive(false);
  }

  return {
    get active() {
      return active;
    },
    async start(frame, onCode) {
      stop();
      const my = ++gen;
      setActive(true);
      let s: QrScanner;
      try {
        s = await startQrScan((text) => {
          if (my !== gen) return;
          stop();
          onCode(text.trim());
        }, looksLikeCode);
      } catch (err) {
        if (my === gen) setActive(false);
        throw err;
      }
      if (my !== gen) {
        s.stop();
        return;
      }
      scanner = s;
      s.video.className = "nst-coop-video";
      frame.appendChild(s.video);
    },
    stop,
  };
}
