import { addDays, idleDaysBetween } from "./dates";
import { BLIND_75 } from "./problems";
import type {
  AppState,
  OpenResult,
  ProblemProgress,
  QueueItem,
  Screen,
} from "./types";

export const SUCCESS_INTERVAL_DAYS = [3, 7, 14, 30] as const;
export const COPY_MINUTES = 20;
export const DEFAULT_SOLVE_MINUTES = 20;
export const MAX_NEW_PER_DAY = 3;

export function freshState(): AppState {
  return {
    version: 1,
    progress: {},
    queue: [],
    queueFinishedOn: null,
    lastActivityDate: null,
    shiftAppliedOn: null,
    cumulativeIdleShiftDays: 0,
    attempt: null,
  };
}

function defaultProgress(): ProblemProgress {
  return {
    solveMinutes: DEFAULT_SOLVE_MINUTES,
    successStep: 0,
    dueOn: null,
    introduced: false,
  };
}

function getProgress(state: AppState, id: string): ProblemProgress {
  return state.progress[id] ?? defaultProgress();
}

function shiftDueDates(state: AppState, deltaDays: number): AppState {
  if (deltaDays <= 0) return state;
  const progress = { ...state.progress };
  for (const [id, p] of Object.entries(progress)) {
    if (p.dueOn) {
      progress[id] = { ...p, dueOn: addDays(p.dueOn, deltaDays) };
    }
  }
  return { ...state, progress };
}

function applyIdleShift(state: AppState, today: string): AppState {
  if (!state.lastActivityDate) {
    return { ...state, shiftAppliedOn: today };
  }
  if (state.shiftAppliedOn === today) {
    return state;
  }
  const target = idleDaysBetween(state.lastActivityDate, today);
  const delta = target - state.cumulativeIdleShiftDays;
  let next = state;
  if (delta > 0) {
    next = shiftDueDates(next, delta);
    next = { ...next, cumulativeIdleShiftDays: target };
  }
  return { ...next, shiftAppliedOn: today };
}

function ensureIntroduced(state: AppState, id: string): AppState {
  const p = getProgress(state, id);
  if (p.introduced) return state;
  return {
    ...state,
    progress: {
      ...state.progress,
      [id]: { ...p, introduced: true },
    },
  };
}

function catalogIndex(id: string): number {
  return BLIND_75.findIndex((p) => p.id === id);
}

function dueReviews(state: AppState, today: string): string[] {
  const due: { id: string; dueOn: string; index: number }[] = [];
  for (const problem of BLIND_75) {
    const p = getProgress(state, problem.id);
    if (p.introduced && p.dueOn && p.dueOn <= today) {
      due.push({ id: problem.id, dueOn: p.dueOn, index: catalogIndex(problem.id) });
    }
  }
  due.sort(
    (a, b) => a.dueOn.localeCompare(b.dueOn) || a.index - b.index,
  );
  return due.map((d) => d.id);
}

function nextNewProblems(state: AppState, limit: number): string[] {
  const ids: string[] = [];
  for (const problem of BLIND_75) {
    if (ids.length >= limit) break;
    const p = getProgress(state, problem.id);
    if (!p.introduced) ids.push(problem.id);
  }
  return ids;
}

function buildQueue(state: AppState, today: string): QueueItem[] {
  const reviews = dueReviews(state, today);
  const newIds =
    reviews.length === 0 ? nextNewProblems(state, MAX_NEW_PER_DAY) : [];
  const ordered = [...reviews, ...newIds];
  return ordered.map((problemId) => ({ problemId, done: false }));
}

function queueHasPending(state: AppState): boolean {
  return state.queue.some((q) => !q.done);
}

function nextQueueProblem(state: AppState): string | null {
  const item = state.queue.find((q) => !q.done);
  return item?.problemId ?? null;
}

function canOpenNewQueue(state: AppState, today: string): boolean {
  if (queueHasPending(state)) return false;
  if (state.queueFinishedOn === null) return true;
  return today > state.queueFinishedOn;
}

function screenForState(state: AppState): Screen {
  if (state.attempt) {
    return { kind: "resume", attempt: state.attempt };
  }
  const next = nextQueueProblem(state);
  if (next) return { kind: "problem", problemId: next };
  return { kind: "caughtUp" };
}

export function openApp(state: AppState, today: string): OpenResult {
  let s = applyIdleShift(state, today);

  if (s.attempt) {
    return { state: s, screen: { kind: "resume", attempt: s.attempt } };
  }

  if (queueHasPending(s)) {
    const next = nextQueueProblem(s);
    return {
      state: s,
      screen: next ? { kind: "problem", problemId: next } : { kind: "caughtUp" },
    };
  }

  if (s.queueFinishedOn === today) {
    return { state: s, screen: { kind: "doneToday" } };
  }

  if (!canOpenNewQueue(s, today)) {
    return { state: s, screen: screenForState(s) };
  }

  return openQueue(s, today);
}

function openQueue(state: AppState, today: string): OpenResult {
  const queue = buildQueue(state, today);
  if (queue.length === 0) {
    return {
      state: { ...state, queue: [], queueFinishedOn: today },
      screen: { kind: "caughtUp" },
    };
  }

  let withIntro = state;
  for (const item of queue) {
    withIntro = ensureIntroduced(withIntro, item.problemId);
  }

  const next = queue[0]!.problemId;
  return {
    state: { ...withIntro, queue, queueFinishedOn: null },
    screen: { kind: "problem", problemId: next },
  };
}

/** Whether another batch can be started after today's queue is finished. */
export function canContinueToday(state: AppState, today: string): boolean {
  return (
    !state.attempt &&
    !queueHasPending(state) &&
    buildQueue(state, today).length > 0
  );
}

/** Starts another batch today, past the usual daily limit, at the user's request. */
export function continueToday(state: AppState, today: string): OpenResult {
  if (!canContinueToday(state, today)) return openApp(state, today);
  return openQueue(state, today);
}

export function startSolve(
  state: AppState,
  problemId: string,
  nowMs: number,
): AppState {
  const minutes = getProgress(state, problemId).solveMinutes;
  return {
    ...state,
    attempt: {
      problemId,
      mode: "solve",
      endsAt: nowMs + minutes * 60_000,
    },
  };
}

function markQueueItemDone(state: AppState, problemId: string, today: string): AppState {
  const queue = state.queue.map((q) =>
    q.problemId === problemId ? { ...q, done: true } : q,
  );
  const allDone = queue.length > 0 && queue.every((q) => q.done);
  return {
    ...state,
    queue,
    queueFinishedOn: allDone ? today : state.queueFinishedOn,
    attempt: null,
  };
}

function successIntervalDays(step: number): number {
  if (step >= SUCCESS_INTERVAL_DAYS.length) {
    return SUCCESS_INTERVAL_DAYS[SUCCESS_INTERVAL_DAYS.length - 1]!;
  }
  return SUCCESS_INTERVAL_DAYS[step]!;
}

export function recordSuccess(state: AppState, today: string): AppState {
  const attempt = state.attempt;
  if (!attempt || attempt.mode !== "solve") return state;

  const id = attempt.problemId;
  const p = getProgress(state, id);
  const interval = successIntervalDays(p.successStep);
  const nextStep = Math.min(p.successStep + 1, SUCCESS_INTERVAL_DAYS.length);

  let s: AppState = {
    ...state,
    progress: {
      ...state.progress,
      [id]: {
        ...p,
        introduced: true,
        successStep: nextStep,
        dueOn: addDays(today, interval),
        solveMinutes: Math.max(5, p.solveMinutes - 5),
      },
    },
    lastActivityDate: today,
    cumulativeIdleShiftDays: 0,
    shiftAppliedOn: today,
  };
  s = markQueueItemDone(s, id, today);
  return s;
}

export function recordFail(state: AppState, today: string, nowMs: number): AppState {
  const attempt = state.attempt;
  if (!attempt || attempt.mode !== "solve") return state;

  const id = attempt.problemId;
  const p = getProgress(state, id);

  return {
    ...state,
    progress: {
      ...state.progress,
      [id]: {
        ...p,
        introduced: true,
        successStep: 0,
        dueOn: addDays(today, 1),
        solveMinutes: p.solveMinutes + 5,
      },
    },
    lastActivityDate: today,
    cumulativeIdleShiftDays: 0,
    shiftAppliedOn: today,
    attempt: {
      problemId: id,
      mode: "copy",
      endsAt: nowMs + COPY_MINUTES * 60_000,
    },
  };
}

export function recordComplete(state: AppState, today: string): AppState {
  const attempt = state.attempt;
  if (!attempt || attempt.mode !== "copy") return state;

  let s = markQueueItemDone(state, attempt.problemId, today);
  return {
    ...s,
    lastActivityDate: today,
    cumulativeIdleShiftDays: 0,
    shiftAppliedOn: today,
  };
}
