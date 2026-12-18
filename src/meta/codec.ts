export const EXPORT_PREFIX = "NST1.";

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_INDEX: Record<string, number> = {};
for (let i = 0; i < B64.length; i++) B64_INDEX[B64.charAt(i)] = i;

export function utf8Encode(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      } else c = 0xfffd;
    } else if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

export function utf8Decode(bytes: readonly number[]): string | null {
  let out = "";
  let i = 0;
  const cont = (k: number): number => {
    const b = bytes[i + k];
    if (b === undefined || (b & 0xc0) !== 0x80) throw new Error("utf8");
    return b & 63;
  };
  try {
    while (i < bytes.length) {
      const b = bytes[i] ?? 0;
      let c: number;
      let n: number;
      if (b < 0x80) {
        c = b;
        n = 1;
      } else if ((b & 0xe0) === 0xc0) {
        c = ((b & 31) << 6) | cont(1);
        n = 2;
      } else if ((b & 0xf0) === 0xe0) {
        c = ((b & 15) << 12) | (cont(1) << 6) | cont(2);
        n = 3;
      } else if ((b & 0xf8) === 0xf0) {
        c = ((b & 7) << 18) | (cont(1) << 12) | (cont(2) << 6) | cont(3);
        n = 4;
      } else return null;
      out += String.fromCodePoint(c);
      i += n;
    }
  } catch {
    return null;
  }
  return out;
}

export function base64Encode(bytes: readonly number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64.charAt((n >> 18) & 63) + B64.charAt((n >> 12) & 63);
    out += b === undefined ? "=" : B64.charAt((n >> 6) & 63);
    out += c === undefined ? "=" : B64.charAt(n & 63);
  }
  return out;
}

export function base64Decode(text: string): number[] | null {
  const s = text.replace(/\s+/g, "").replace(/=+$/, "");
  if (s.length % 4 === 1) return null;
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s) {
    const v = B64_INDEX[ch];
    if (v === undefined) return null;
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return out;
}

export function encodeExport(json: string): string {
  return EXPORT_PREFIX + base64Encode(utf8Encode(json));
}

export function decodeExport(text: string): string | null {
  if (typeof text !== "string") return null;
  const t = text.trim();
  if (!t.startsWith(EXPORT_PREFIX)) return null;
  const bytes = base64Decode(t.slice(EXPORT_PREFIX.length));
  if (!bytes || bytes.length === 0) return null;
  return utf8Decode(bytes);
}
