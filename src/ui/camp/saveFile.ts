interface SaveFileNative {
  save(opts: { name: string; text: string }): Promise<{ saved: boolean }>;
}

export const SAVE_FILE_ACCEPT = ".txt,text/plain";
const MAX_FILE_BYTES = 1 << 20;

function isNative(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

let native: SaveFileNative | null = null;

async function nativePlugin(): Promise<SaveFileNative> {
  if (!native) {
    const { registerPlugin } = await import("@capacitor/core");
    native = registerPlugin<SaveFileNative>("SaveFile");
  }
  return native;
}

export function saveFileName(now = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, "0");
  return `DaNguyetSatThu-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.txt`;
}

export async function saveTextFile(name: string, text: string): Promise<boolean> {
  if (isNative()) {
    const r = await (await nativePlugin()).save({ name, text });
    return r.saved;
  }
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}

export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = SAVE_FILE_ACCEPT;
    input.style.display = "none";
    let settled = false;
    const done = (v: string | null, err?: Error): void => {
      if (settled) return;
      settled = true;
      input.remove();
      if (err) reject(err);
      else resolve(v);
    };
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return done(null);
      if (file.size > MAX_FILE_BYTES) return done(null, new Error("big"));
      file.text().then((s) => done(s), () => done(null, new Error("read")));
    });
    input.addEventListener("cancel", () => done(null));
    document.body.appendChild(input);
    input.click();
  });
}
