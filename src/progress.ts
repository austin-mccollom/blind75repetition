import { daysBetween } from "./dates";
import { BLIND_75, type Problem } from "./problems";
import { SUCCESS_INTERVAL_DAYS } from "./schedule";
import type { AppState } from "./types";

export type ProblemStatus = "mastered" | "reviewing" | "learning" | "new";

export interface ProblemRow {
  problem: Problem;
  status: ProblemStatus;
  dueOn: string | null;
}

export interface ProgressSummary {
  total: number;
  attempted: number;
  counts: Record<ProblemStatus, number>;
  queueDone: number;
  queueTotal: number;
  dueNow: number;
  dueNextWeek: number;
  rows: ProblemRow[];
}

/** A problem has a due date only once it has been attempted. */
function statusOf(successStep: number, dueOn: string | null): ProblemStatus {
  if (!dueOn) return "new";
  if (successStep >= SUCCESS_INTERVAL_DAYS.length) return "mastered";
  return successStep > 0 ? "reviewing" : "learning";
}

export function summarize(state: AppState, today: string): ProgressSummary {
  const counts = { mastered: 0, reviewing: 0, learning: 0, new: 0 };
  let dueNow = 0;
  let dueNextWeek = 0;

  const rows = BLIND_75.map((problem): ProblemRow => {
    const p = state.progress[problem.id];
    const dueOn = p?.dueOn ?? null;
    const status = statusOf(p?.successStep ?? 0, dueOn);
    counts[status]++;
    if (dueOn) {
      const days = daysBetween(today, dueOn);
      if (days <= 0) dueNow++;
      else if (days <= 7) dueNextWeek++;
    }
    return { problem, status, dueOn };
  });

  return {
    total: rows.length,
    attempted: rows.length - counts.new,
    counts,
    queueDone: state.queue.filter((q) => q.done).length,
    queueTotal: state.queue.length,
    dueNow,
    dueNextWeek,
    rows,
  };
}

export function dueLabel(dueOn: string | null, today: string): string {
  if (!dueOn) return "";
  const days = daysBetween(today, dueOn);
  if (days <= 0) return "Due now";
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}
