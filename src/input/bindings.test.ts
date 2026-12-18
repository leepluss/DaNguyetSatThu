import { afterEach, describe, expect, it } from "vitest";
import { bindingOf, getBindings, isDefaultBindings, onBindingsChange, resetBindings, setBinding } from "./bindings";

afterEach(() => resetBindings());

describe("key bindings", () => {
  it("starts on the defaults", () => {
    expect(isDefaultBindings()).toBe(true);
    expect(getBindings().buttons.Skill1).toEqual(["KeyQ"]);
    expect(getBindings().moveUp).toEqual(["KeyW", "ArrowUp"]);
  });

  it("rebinds a free key", () => {
    expect(setBinding("Skill1", "KeyZ")).toBeNull();
    expect(bindingOf("Skill1")).toBe("KeyZ");
    expect(getBindings().buttons.Skill1).toEqual(["KeyZ"]);
    expect(isDefaultBindings()).toBe(false);
  });

  it("swaps when the key is taken", () => {
    expect(setBinding("Skill1", "KeyE")).toBe("Skill2");
    expect(bindingOf("Skill1")).toBe("KeyE");
    expect(bindingOf("Skill2")).toBe("KeyQ");
  });

  it("refuses reserved keys", () => {
    expect(setBinding("Dash", "Escape")).toBe(false);
    expect(setBinding("Dash", "Tab")).toBe(false);
    expect(setBinding("Dash", "KeyT")).toBe(false);
    expect(bindingOf("Dash")).toBe("Space");
  });

  it("drops an arrow alternate once the arrow is bound elsewhere", () => {
    setBinding("Dash", "ArrowUp");
    expect(getBindings().moveUp).toEqual(["KeyW"]);
    expect(getBindings().buttons.Dash).toEqual(["ArrowUp"]);
  });

  it("notifies and resets", () => {
    let n = 0;
    const off = onBindingsChange(() => n++);
    setBinding("Ultimate", "KeyG");
    resetBindings();
    off();
    expect(n).toBe(2);
    expect(bindingOf("Ultimate")).toBe("KeyF");
  });
});
