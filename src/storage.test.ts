import { describe, expect, it } from "vitest";
import { freshState } from "./schedule";
import { parseState, serializeState, validateState } from "./storage";

describe("storage", () => {
  it("round-trips state through JSON", () => {
    const state = freshState();
    state.progress["contains-duplicate"] = {
      solveMinutes: 15,
      successStep: 1,
      dueOn: "2025-01-10",
      introduced: true,
    };
    const json = serializeState(state);
    const loaded = parseState(json);
    expect(loaded).toEqual(state);
  });

  it("rejects wrong version", () => {
    const bad = { ...freshState(), version: 2 };
    expect(() => validateState(bad)).toThrow(/version/);
  });

  it("rejects unknown problem ids", () => {
    const bad = {
      ...freshState(),
      progress: { "not-a-problem": { solveMinutes: 20, successStep: 0, dueOn: null, introduced: false } },
    };
    expect(() => validateState(bad)).toThrow(/unknown problem/);
  });
});
