import { afterEach, describe, expect, it } from "vitest";
import { isNativeApp } from "./device";

const g = globalThis as { window?: unknown };
const had = "window" in g;
const prev = g.window;

afterEach(() => {
  if (had) g.window = prev;
  else delete g.window;
});

describe("nhận diện bản APK", () => {
  it("có cầu nối Capacitor native thì là APK", () => {
    g.window = { Capacitor: { isNativePlatform: () => true } };
    expect(isNativeApp()).toBe(true);
  });

  it("trình duyệt thường hoặc Capacitor bản web thì không phải", () => {
    g.window = {};
    expect(isNativeApp()).toBe(false);
    g.window = { Capacitor: { isNativePlatform: () => false } };
    expect(isNativeApp()).toBe(false);
  });
});
