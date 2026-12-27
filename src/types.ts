export type AttemptMode = "solve" | "copy";

export interface Attempt {
  problemId: string;
  mode: AttemptMode;
  endsAt: number;
}

export interface ProblemProgress {
  solveMinutes: number;
  successStep: number;
  dueOn: string | null;
  introduced: boolean;
}

export interface QueueItem {
  problemId: string;
  done: boolean;
}

export interface AppState {
  version: 1;
  progress: Record<string, ProblemProgress>;
  queue: QueueItem[];
  queueFinishedOn: string | null;
  lastActivityDate: string | null;
  shiftAppliedOn: string | null;
  cumulativeIdleShiftDays: number;
  attempt: Attempt | null;
}

export type Screen =
  | { kind: "resume"; attempt: Attempt }
  | { kind: "problem"; problemId: string }
  | { kind: "doneToday" }
  | { kind: "caughtUp" };

export interface OpenResult {
  state: AppState;
  screen: Screen;
}
