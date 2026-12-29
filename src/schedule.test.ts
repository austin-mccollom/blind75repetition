import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import {
  canContinueToday,
  continueToday,
  freshState,
  openApp,
  recordComplete,
  recordFail,
  recordSuccess,
  startSolve,
} from "./schedule";

const MON = "2025-01-06";
const TUE = "2025-01-07";
const WED = "2025-01-08";
const THU = "2025-01-09";
const FRI = "2025-01-10";

const A = "contains-duplicate";
const B = "valid-anagram";
const C = "two-sum";
const D = "group-anagrams";
const E = "top-k-frequent-elements";
const F = "product-of-array-except-self";

function succeed(state: ReturnType<typeof freshState>, today: string, id: string) {
  let s = startSolve(state, id, Date.now());
  return recordSuccess(s, today);
}

describe("continueToday", () => {
  it("starts the next batch the same day and locks again when finished", () => {
    let s = openApp(freshState(), MON).state;
    expect(canContinueToday(s, MON)).toBe(false);
    for (const id of [A, B, C]) s = succeed(s, MON, id);
    expect(openApp(s, MON).screen).toEqual({ kind: "doneToday" });

    const more = continueToday(s, MON);
    expect(more.screen).toEqual({ kind: "problem", problemId: D });
    expect(more.state.queue.map((q) => q.problemId)).toEqual([D, E, F]);
    expect(openApp(more.state, MON).screen).toEqual(more.screen);
    expect(more.state.progress[A]).toEqual(s.progress[A]);

    s = more.state;
    for (const id of [D, E, F]) s = succeed(s, MON, id);
    expect(openApp(s, MON).screen).toEqual({ kind: "doneToday" });
  });
});

describe("schedule", () => {
  it("Monday–Thursday queue story", () => {
    let s = freshState();
    let open = openApp(s, MON);
    expect(open.screen).toEqual({ kind: "problem", problemId: A });
    s = open.state;

    s = succeed(s, MON, A);
    s = succeed(s, MON, B);
    s = succeed(s, MON, C);
    expect(s.progress[A]?.dueOn).toBe(addDays(MON, 3));
    expect(s.progress[B]?.dueOn).toBe(addDays(MON, 3));
    expect(s.progress[C]?.dueOn).toBe(addDays(MON, 3));
    expect(s.queueFinishedOn).toBe(MON);

    open = openApp(s, TUE);
    expect(open.screen.kind).toBe("problem");
    expect([D, E, F]).toContain(
      open.screen.kind === "problem" ? open.screen.problemId : "",
    );
    s = open.state;
    expect(s.queue.map((q) => q.problemId)).toEqual([D, E, F]);

    s = succeed(s, TUE, D);
    expect(s.progress[D]?.dueOn).toBe(addDays(TUE, 3));
    expect(s.queue.some((q) => !q.done)).toBe(true);

    open = openApp(s, WED);
    expect(open.screen).toEqual({ kind: "problem", problemId: E });
    s = succeed(s, WED, E);
    s = succeed(s, WED, F);
    expect(s.queueFinishedOn).toBe(WED);

    open = openApp(s, THU);
    expect(open.screen.kind).toBe("problem");
    const thuIds = open.state.queue.map((q) => q.problemId);
    expect(thuIds).toEqual([A, B, C]);
  });

  it("idle Wednesday shifts due dates; Thursday still E and F", () => {
    let s = freshState();
    let open = openApp(s, MON);
    s = open.state;
    s = succeed(s, MON, A);
    s = succeed(s, MON, B);
    s = succeed(s, MON, C);

    open = openApp(s, TUE);
    s = open.state;
    s = succeed(s, TUE, D);

    open = openApp(s, WED);
    s = open.state;
    expect(s.progress[A]?.dueOn).toBe(addDays(THU, 0));
    expect(s.progress[D]?.dueOn).toBe(FRI);

    open = openApp(s, THU);
    expect(open.screen).toEqual({ kind: "problem", problemId: E });
    expect(
      open.state.queue.filter((q) => !q.done).map((q) => q.problemId),
    ).toEqual([E, F]);
  });

  it("fail schedules due tomorrow and resets success ladder", () => {
    let s = freshState();
    const open = openApp(s, MON);
    s = startSolve(open.state, A, 0);
    s = recordSuccess(s, MON);
    expect(s.progress[A]?.successStep).toBe(1);

    s = startSolve(s, A, 0);
    s = recordFail(s, TUE, 0);
    expect(s.progress[A]?.dueOn).toBe(addDays(TUE, 1));
    expect(s.progress[A]?.successStep).toBe(0);
    expect(s.progress[A]?.solveMinutes).toBe(20);
    expect(s.attempt?.mode).toBe("copy");

    s = recordComplete(s, TUE);
    expect(s.attempt).toBeNull();
  });

  it("success intervals 3, 7, 14, 30, 30", () => {
    let s = freshState();
    const open = openApp(s, MON);
    s = open.state;
    const days = [MON, TUE, WED, THU, FRI];
    for (let i = 0; i < 5; i++) {
      s = startSolve(s, A, 0);
      s = recordSuccess(s, days[i]!);
      const expected = [3, 7, 14, 30, 30][i];
      expect(s.progress[A]?.dueOn).toBe(addDays(days[i]!, expected!));
    }
    expect(s.progress[A]?.successStep).toBe(4);
  });

  it("solve minutes decrease on success and increase on fail", () => {
    let s = freshState();
    const open = openApp(s, MON);
    s = open.state;
    expect(s.progress[A]?.solveMinutes ?? 20).toBe(20);

    s = startSolve(s, A, 0);
    s = recordSuccess(s, MON);
    expect(s.progress[A]?.solveMinutes).toBe(15);

    s = startSolve(s, A, 0);
    s = recordSuccess(s, TUE);
    expect(s.progress[A]?.solveMinutes).toBe(10);

    s = startSolve(s, A, 0);
    s = recordSuccess(s, WED);
    expect(s.progress[A]?.solveMinutes).toBe(5);

    s = startSolve(s, A, 0);
    s = recordSuccess(s, THU);
    expect(s.progress[A]?.solveMinutes).toBe(5);

    s = startSolve(s, A, 0);
    s = recordFail(s, FRI, 0);
    expect(s.progress[A]?.solveMinutes).toBe(10);
  });
});
