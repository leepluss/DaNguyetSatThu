import qrcode from "qrcode-generator";

export function qrSvg(text: string): string {
  const qr = qrcode(0, "L");
  qr.addData(text, "Byte");
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}

export function mountQr(el: HTMLElement, text: string): void {
  el.innerHTML = qrSvg(text);
  const svg = el.querySelector("svg");
  if (svg) {
    svg.setAttribute("role", "img");
    svg.style.width = "100%";
    svg.style.height = "100%";
    svg.style.display = "block";
  }
}

export interface QrScanner {
  readonly video: HTMLVideoElement;
  stop(): void;
}

interface DetectorLike {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>;
}

function nativeDetector(): DetectorLike | null {
  const Ctor = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => DetectorLike })
    .BarcodeDetector;
  if (!Ctor) return null;
  try {
    return new Ctor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

export function canScan(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

export async function startQrScan(
  onResult: (text: string) => void,
  accept: (text: string) => boolean = () => true,
  maxScan = 640,
): Promise<QrScanner> {
  if (!canScan()) throw new Error("coop.err.camera");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch {
    throw new Error("coop.err.camera");
  }
  const video = document.createElement("video");
  video.setAttribute("playsinline", "");
  video.muted = true;
  video.srcObject = stream;
  void video.play().catch(() => {});

  const native = nativeDetector();
  let jsqr: ((d: Uint8ClampedArray, w: number, h: number) => { data: string } | null) | null = null;
  if (!native) jsqr = (await import("jsqr")).default;
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d", { willReadFrequently: true });

  let stopped = false;
  let timer = 0;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(timer);
    for (const t of stream.getTracks()) t.stop();
    video.srcObject = null;
  };

  const tick = async (): Promise<void> => {
    if (stopped) return;
    let found: string | null = null;
    if (video.readyState >= 2 && video.videoWidth > 0) {
      try {
        if (native) {
          const codes = await native.detect(video);
          for (const c of codes) if (accept(c.rawValue)) found = c.rawValue;
        } else if (jsqr && g) {
          const scale = Math.min(1, maxScan / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          g.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = g.getImageData(0, 0, canvas.width, canvas.height);
          const r = jsqr(img.data, img.width, img.height);
          if (r && accept(r.data)) found = r.data;
        }
      } catch {
      }
    }
    if (stopped) return;
    if (found !== null) {
      stop();
      onResult(found);
      return;
    }
    timer = window.setTimeout(() => void tick(), 120);
  };
  void tick();
  return { video, stop };
}
