import { Animation } from "@babylonjs/core/Animations/animation";
import { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { afterEach, describe, expect, it } from "vitest";
import { pruneConstantChannels } from "./pruneAnims";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

function makeScene(): Scene {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  cleanups.push(() => {
    scene.dispose();
    engine.dispose();
  });
  return scene;
}

function vecAnim(name: string, prop: string, values: Vector3[]): Animation {
  const a = new Animation(name, prop, 30, Animation.ANIMATIONTYPE_VECTOR3);
  a.setKeys(values.map((value, frame) => ({ frame: frame * 10, value })));
  return a;
}

function quatAnim(name: string, values: Quaternion[]): Animation {
  const a = new Animation(name, "rotationQuaternion", 30, Animation.ANIMATIONTYPE_QUATERNION);
  a.setKeys(values.map((value, frame) => ({ frame: frame * 10, value })));
  return a;
}

describe("bỏ kênh animation không đổi", () => {
  it("bỏ kênh hằng giống nhau ở mọi clip, gán sẵn giá trị lên node", () => {
    const scene = makeScene();
    const arm = new TransformNode("arm", scene);
    const leg = new TransformNode("leg", scene);
    const idle = new AnimationGroup("idle", scene);
    const run = new AnimationGroup("run", scene);
    const one = new Vector3(1, 1, 1);
    const offset = new Vector3(0, 0.5, 0);
    idle.addTargetedAnimation(vecAnim("s1", "scaling", [one, one, one]), arm);
    run.addTargetedAnimation(vecAnim("s2", "scaling", [one, one]), arm);
    idle.addTargetedAnimation(vecAnim("p1", "position", [offset, offset]), arm);
    run.addTargetedAnimation(vecAnim("p2", "position", [offset, offset, offset]), arm);
    idle.addTargetedAnimation(quatAnim("r1", [Quaternion.Identity(), Quaternion.RotationAxis(Vector3.Up(), 1)]), leg);
    run.addTargetedAnimation(quatAnim("r2", [Quaternion.Identity(), Quaternion.Identity()]), leg);

    const removed = pruneConstantChannels([idle, run]);

    expect(removed).toBe(4);
    expect(idle.targetedAnimations.map((t) => t.animation.name)).toEqual(["r1"]);
    expect(run.targetedAnimations.map((t) => t.animation.name)).toEqual(["r2"]);
    expect(arm.position.y).toBeCloseTo(0.5);
    expect(arm.scaling.x).toBeCloseTo(1);
  });

  it("giữ kênh hằng nếu mỗi clip giữ một giá trị khác nhau", () => {
    const scene = makeScene();
    const hand = new TransformNode("hand", scene);
    const idle = new AnimationGroup("idle", scene);
    const attack = new AnimationGroup("attack", scene);
    idle.addTargetedAnimation(vecAnim("a", "position", [Vector3.Zero(), Vector3.Zero()]), hand);
    idle.addTargetedAnimation(vecAnim("keep1", "scaling", [new Vector3(1, 1, 1), new Vector3(2, 2, 2)]), hand);
    attack.addTargetedAnimation(vecAnim("b", "position", [new Vector3(0, 1, 0), new Vector3(0, 1, 0)]), hand);
    attack.addTargetedAnimation(vecAnim("keep2", "scaling", [new Vector3(1, 1, 1), new Vector3(1, 1, 1)]), hand);

    expect(pruneConstantChannels([idle, attack])).toBe(0);
    expect(idle.targetedAnimations).toHaveLength(2);
    expect(attack.targetedAnimations).toHaveLength(2);
  });

  it("giữ kênh hằng nếu có clip không điều khiển kênh đó", () => {
    const scene = makeScene();
    const thumb = new TransformNode("thumb", scene);
    const idle = new AnimationGroup("idle", scene);
    const death = new AnimationGroup("death", scene);
    const bent = new Vector3(0, 0.2, 0);
    idle.addTargetedAnimation(vecAnim("t", "position", [bent, bent]), thumb);
    idle.addTargetedAnimation(vecAnim("s", "scaling", [new Vector3(1, 1, 1), new Vector3(1.2, 1, 1)]), thumb);
    death.addTargetedAnimation(vecAnim("d", "scaling", [new Vector3(1, 1, 1), new Vector3(0.5, 1, 1)]), thumb);

    expect(pruneConstantChannels([idle, death])).toBe(0);
    expect(idle.targetedAnimations).toHaveLength(2);
    expect(thumb.position.y).toBe(0);
  });

  it("không làm rỗng clip và giữ nguyên khoảng khung", () => {
    const scene = makeScene();
    const n = new TransformNode("n", scene);
    const g = new AnimationGroup("pose", scene);
    const one = new Vector3(1, 1, 1);
    g.addTargetedAnimation(vecAnim("s", "scaling", [one, one, one]), n);
    g.addTargetedAnimation(vecAnim("p", "position", [Vector3.Zero(), Vector3.Zero(), Vector3.Zero()]), n);
    const from = g.from;
    const to = g.to;

    expect(pruneConstantChannels([g])).toBe(1);
    expect(g.targetedAnimations).toHaveLength(1);
    expect(g.from).toBe(from);
    expect(g.to).toBe(to);
  });
});
