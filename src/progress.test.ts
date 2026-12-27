import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { dueLabel, summarize } from "./progress";
import { freshState, openApp, recordFail, recordSuccess, startSolve } from "./schedule";

const DAY = "2025-01-06";
const A = "contains-duplicate";
const B = "valid-anagram";

describe("progress", () => {
  it("counts queued but unattempted problems as new", () => {
    const s = summarize(openApp(freshState(), DAY).state, DAY);
    expect(s.attempted).toBe(0);
    expect(s.counts.new).toBe(s.total);
    expect([s.queueDone, s.queueTotal]).toEqual([0, 3]);
  });

  it("separates passed and failed problems", () => {
    let state = openApp(freshState(), DAY).state;
    state = recordSuccess(startSolve(state, A, 0), DAY);
    state = recordFail(startSolve(state, B, 0), DAY, 0);
    const s = summarize(state, DAY);
    expect(s.counts).toEqual({ mastered: 0, reviewing: 1, learning: 1, new: s.total - 2 });
    expect([s.attempted, s.queueDone, s.dueNow, s.dueNextWeek]).toEqual([2, 1, 0, 2]);
    expect(summarize(state, addDays(DAY, 1)).dueNow).toBe(1);
  });

  it("marks a problem mastered after four passes in a row", () => {
    let state = freshState();
    for (let i = 0; i < 3; i++) state = recordSuccess(startSolve(state, A, 0), DAY);
    expect(summarize(state, DAY).counts.mastered).toBe(0);
    state = recordSuccess(startSolve(state, A, 0), DAY);
    expect(summarize(state, DAY).counts.mastered).toBe(1);
  });

  it("labels due dates", () => {
    const labels = [-2, 0, 1, 3].map((d) => dueLabel(addDays(DAY, d), DAY));
    expect(labels).toEqual(["Due now", "Due now", "Tomorrow", "In 3 days"]);
    expect(dueLabel(null, DAY)).toBe("");
  });
});
