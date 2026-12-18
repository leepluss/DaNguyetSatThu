import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { afterEach, describe, expect, it } from "vitest";
import { CAMERA_MOTION, type CameraMotionScale } from "./cameraMotion";
import { CAMERA_FEEL, CAMP_FRAMING, CameraRig, DEFAULT_CAMERA_RIG } from "./cameraRig";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

function makeRig(): CameraRig {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  cleanups.push(() => {
    scene.dispose();
    engine.dispose();
  });
  const rig = new CameraRig(scene);
  rig.snapTo(0, 0);
  return rig;
}

function run(rig: CameraRig, seconds: number, onFrame?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 60) {
    rig.follow(0, 0, 1 / 60);
    rig.update(1 / 60);
    onFrame?.();
  }
}

describe("CameraRig", () => {
  it("cú giật đẩy camera theo hướng đòn khoảng đúng biên độ rồi về chỗ", () => {
    const rig = makeRig();
    rig.kick(1, 0, 0.3);
    let peak = 0;
    let side = 0;
    run(rig, 1, () => {
      peak = Math.max(peak, rig.camera.target.x);
      side = Math.max(side, Math.abs(rig.camera.target.z));
    });
    expect(peak).toBeGreaterThan(0.27);
    expect(peak).toBeLessThan(0.31);
    expect(side).toBeLessThan(1e-9);
    expect(Math.abs(rig.camera.target.x)).toBeLessThan(0.005);
  });

  it("nhiều cú giật cùng lúc không vượt giới hạn", () => {
    const rig = makeRig();
    for (let i = 0; i < 6; i++) rig.kick(0, 1, 0.3);
    let peak = 0;
    run(rig, 0.5, () => {
      peak = Math.max(peak, rig.camera.target.z);
    });
    expect(peak).toBeLessThanOrEqual(CAMERA_FEEL.kickMaxPeak + 1e-6);
    expect(peak).toBeGreaterThan(CAMERA_FEEL.kickMaxPeak * 0.9);
  });

  it("dời trước trượt mượt tới đích, không nhảy giật", () => {
    const rig = makeRig();
    rig.setLookAhead(2, -1);
    run(rig, 1 / 60);
    expect(rig.camera.target.x).toBeGreaterThan(0);
    expect(rig.camera.target.x).toBeLessThan(0.2);
    run(rig, 3);
    expect(rig.camera.target.x).toBeCloseTo(2, 2);
    expect(rig.camera.target.z).toBeCloseTo(-1, 2);
  });

  it("snapTo đặt thẳng camera ở vị trí đã cộng độ dời trước", () => {
    const rig = makeRig();
    rig.setLookAhead(1, 0);
    rig.snapTo(5, 5);
    expect(rig.camera.target.x).toBeCloseTo(6);
    expect(rig.camera.target.z).toBeCloseTo(5);
  });

  it("ở trại lửa bỏ dời trước và cú giật; ra trận thì bắt đầu lại từ giữa", () => {
    const rig = makeRig();
    rig.setLookAhead(2, 0);
    run(rig, 2);
    rig.setFraming(CAMP_FRAMING);
    expect(rig.getLookAhead()).toEqual({ x: 0, z: 0 });
    rig.kick(1, 0, 0.3);
    expect(rig.getKickOffset()).toEqual({ x: 0, z: 0 });
    run(rig, 0.2);
    expect(rig.getKickOffset()).toEqual({ x: 0, z: 0 });
    rig.setFraming(null);
    run(rig, 1 / 60);
    expect(Math.abs(rig.camera.target.x)).toBeLessThan(1e-9);
  });
});

function shakeExtent(scale: CameraMotionScale): number {
  const rig = makeRig();
  rig.setMotion(scale);
  rig.addTrauma(1);
  let m = 0;
  run(rig, 0.5, () => {
    m = Math.max(m, Math.hypot(rig.camera.target.x, rig.camera.target.z));
  });
  return m;
}

describe("CameraRig theo mức chuyển động", () => {
  it("tắt: không rung, không giật, không dời trước, không chúi gần", () => {
    const rig = makeRig();
    rig.setMotion(CAMERA_MOTION.off);
    rig.setLookAhead(2, 1);
    rig.setZoomPunch(0.3);
    rig.addTrauma(1);
    rig.kick(1, 0, 0.3);
    const alpha = rig.camera.alpha;
    const beta = rig.camera.beta;
    let drift = 0;
    run(rig, 1, () => {
      const c = rig.camera;
      drift = Math.max(
        drift,
        Math.hypot(c.target.x, c.target.z),
        Math.abs(c.alpha - alpha),
        Math.abs(c.beta - beta),
        Math.abs(c.fov - DEFAULT_CAMERA_RIG.fov),
      );
    });
    expect(drift).toBeLessThan(1e-9);
  });

  it("giảm: cú giật và rung nhỏ lại đúng tỉ lệ", () => {
    const rig = makeRig();
    rig.setMotion(CAMERA_MOTION.reduced);
    rig.kick(1, 0, 0.3);
    let peak = 0;
    run(rig, 1, () => {
      peak = Math.max(peak, rig.camera.target.x);
    });
    expect(peak).toBeCloseTo(0.3 * CAMERA_MOTION.reduced.kick, 2);
    const full = shakeExtent(CAMERA_MOTION.full);
    expect(full).toBeGreaterThan(0.05);
    expect(shakeExtent(CAMERA_MOTION.reduced) / full).toBeCloseTo(CAMERA_MOTION.reduced.shake, 6);
  });

  it("đổi mức giữa trận áp lại ngay độ dời trước và chúi gần đang có", () => {
    const rig = makeRig();
    rig.setLookAhead(2, 0);
    rig.setZoomPunch(0.2);
    run(rig, 3);
    expect(rig.getLookAhead().x).toBeCloseTo(2, 2);
    expect(rig.camera.fov).toBeCloseTo(DEFAULT_CAMERA_RIG.fov * 0.8, 6);
    rig.setMotion(CAMERA_MOTION.off);
    run(rig, 3);
    expect(rig.getLookAhead().x).toBeCloseTo(0, 2);
    expect(rig.camera.fov).toBeCloseTo(DEFAULT_CAMERA_RIG.fov, 6);
    rig.setMotion(CAMERA_MOTION.reduced);
    run(rig, 3);
    expect(rig.getLookAhead().x).toBeCloseTo(2 * CAMERA_MOTION.reduced.lead, 2);
    expect(rig.camera.fov).toBeCloseTo(DEFAULT_CAMERA_RIG.fov * (1 - 0.2 * CAMERA_MOTION.reduced.zoom), 6);
  });

  it("chuyển sang tắt khi cú giật đang chạy thì camera về chỗ ngay", () => {
    const rig = makeRig();
    rig.kick(0, 1, 0.3);
    run(rig, 2 / 60);
    expect(rig.getKickOffset().z).toBeGreaterThan(0.05);
    rig.setMotion(CAMERA_MOTION.off);
    expect(rig.getKickOffset()).toEqual({ x: 0, z: 0 });
    run(rig, 1 / 60);
    expect(Math.abs(rig.camera.target.z)).toBeLessThan(1e-9);
  });
});
