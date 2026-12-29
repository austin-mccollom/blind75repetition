import "./styles.css";
import {
  notifyTimerEnd,
  playTimerEndBeep,
  primeAudioOnUserGesture,
  requestNotificationPermission,
  resetAlarmState,
} from "./alarm";
import { todayLocal } from "./dates";
import { getProblem } from "./problems";
import {
  canContinueToday,
  continueToday,
  openApp,
  recordComplete,
  recordFail,
  recordSuccess,
  startSolve,
} from "./schedule";
import { mountSidebar } from "./sidebar";
import {
  loadOrFresh,
  parseState,
  saveToLocalStorage,
  serializeState,
} from "./storage";
import type { AppState, Screen } from "./types";
import { formatRemainingMs, remainingMs } from "./timer";

const app = document.querySelector<HTMLDivElement>("#app")!;
const updateSidebar = mountSidebar();
let state: AppState = loadOrFresh();
let screen: Screen = { kind: "caughtUp" };
let tickTimer: number | null = null;
let alarmFiredForEndsAt: number | null = null;

function persist(next: AppState): void {
  state = next;
  saveToLocalStorage(state);
}

function syncOpen(): void {
  const today = todayLocal();
  const result = openApp(state, today);
  state = result.state;
  screen = result.screen;
  saveToLocalStorage(state);
  resetAlarmState();
  alarmFiredForEndsAt = null;
}

function startTicking(): void {
  if (tickTimer !== null) return;
  tickTimer = window.setInterval(() => {
    render();
    maybeAlarm();
  }, 250);
}

function maybeAlarm(): void {
  if (!state.attempt) return;
  const now = Date.now();
  if (now < state.attempt.endsAt) return;
  if (alarmFiredForEndsAt === state.attempt.endsAt) return;
  alarmFiredForEndsAt = state.attempt.endsAt;
  playTimerEndBeep();
  const problem = getProblem(state.attempt.problemId);
  notifyTimerEnd(problem?.title ?? "Problem", state.attempt.endsAt);
}

function render(): void {
  updateSidebar(state, todayLocal());
  app.innerHTML = "";

  const header = document.createElement("header");
  const h1 = document.createElement("h1");
  h1.textContent = "Blind 75 repetition";
  const sub = document.createElement("p");
  sub.className = "sub";
  sub.textContent = "Solve on NeetCode. This tab runs your queue and timer.";
  header.append(h1, sub);
  app.append(header);

  const card = document.createElement("div");
  card.className = "card";
  app.append(card);

  if (screen.kind === "doneToday") {
    const msg = document.createElement("p");
    msg.className = "status-msg";
    msg.textContent = "Done for today";
    card.append(msg);
    if (canContinueToday(state, todayLocal())) {
      const actions = document.createElement("div");
      actions.className = "actions";
      const moreBtn = document.createElement("button");
      moreBtn.className = "primary";
      moreBtn.textContent = "Keep going";
      moreBtn.addEventListener("click", () => {
        const result = continueToday(state, todayLocal());
        persist(result.state);
        screen = result.screen;
        render();
      });
      actions.append(moreBtn);
      card.append(actions);
    }
  } else if (screen.kind === "caughtUp") {
    const msg = document.createElement("p");
    msg.className = "status-msg";
    msg.textContent = "Nothing due — you're caught up";
    card.append(msg);
  } else if (screen.kind === "problem" || screen.kind === "resume") {
    const problemId =
      screen.kind === "resume" ? screen.attempt.problemId : screen.problemId;
    const problem = getProblem(problemId);
    const attempt = state.attempt;
    const mode = attempt?.mode ?? null;
    const endsAt = attempt?.endsAt ?? null;
    const now = Date.now();
    const rem = endsAt !== null ? remainingMs(endsAt, now) : null;

    const modeLabel = document.createElement("div");
    modeLabel.className = "mode-label";
    if (mode === "copy") {
      modeLabel.textContent = "Copy solution (20 min)";
    } else if (attempt) {
      modeLabel.textContent = "Solve attempt";
    } else {
      modeLabel.textContent = "Up next";
    }
    card.append(modeLabel);

    const title = document.createElement("h2");
    title.className = "problem-title";
    title.textContent = problem?.title ?? problemId;
    card.append(title);

    if (problem) {
      const link = document.createElement("a");
      link.className = "neetcode";
      link.href = problem.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open on NeetCode";
      card.append(link);
    }

    if (attempt && rem !== null) {
      const timerEl = document.createElement("div");
      timerEl.className = "timer" + (rem === 0 ? " expired" : "");
      timerEl.textContent = formatRemainingMs(rem);
      card.append(timerEl);
    }

    const actions = document.createElement("div");
    actions.className = "actions";
    card.append(actions);

    if (!attempt) {
      const startBtn = document.createElement("button");
      startBtn.className = "primary";
      startBtn.textContent = "Start timer";
      startBtn.addEventListener("click", () => {
        primeAudioOnUserGesture();
        void requestNotificationPermission();
        persist(startSolve(state, problemId, Date.now()));
        screen = { kind: "resume", attempt: state.attempt! };
        startTicking();
        render();
      });
      actions.append(startBtn);
    } else if (mode === "solve") {
      const successBtn = document.createElement("button");
      successBtn.className = "success";
      successBtn.textContent = "Success";
      successBtn.addEventListener("click", () => {
        persist(recordSuccess(state, todayLocal()));
        syncOpen();
        render();
      });

      const failBtn = document.createElement("button");
      failBtn.className = "fail";
      failBtn.textContent = "Fail";
      failBtn.addEventListener("click", () => {
        persist(recordFail(state, todayLocal(), Date.now()));
        screen = { kind: "resume", attempt: state.attempt! };
        resetAlarmState();
        alarmFiredForEndsAt = null;
        render();
      });
      actions.append(successBtn, failBtn);
    } else if (mode === "copy") {
      const hint = document.createElement("p");
      hint.className = "hint";
      hint.textContent =
        "Read the solution, type it in on NeetCode, submit, then tap Complete.";
      card.append(hint);

      const completeBtn = document.createElement("button");
      completeBtn.className = "primary";
      completeBtn.textContent = "Complete";
      completeBtn.addEventListener("click", () => {
        persist(recordComplete(state, todayLocal()));
        syncOpen();
        render();
      });
      actions.append(completeBtn);
    }
  }

  const backupRow = document.createElement("div");
  backupRow.className = "backup-row";

  const downloadBtn = document.createElement("button");
  downloadBtn.className = "secondary";
  downloadBtn.textContent = "Download backup";
  downloadBtn.addEventListener("click", () => {
    const blob = new Blob([serializeState(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blind75-backup-${todayLocal()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "application/json,.json";
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const loaded = parseState(text);
      persist(loaded);
      syncOpen();
      render();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not load backup");
    }
    fileInput.value = "";
  });

  backupRow.append(downloadBtn, fileInput);
  app.append(backupRow);
}

document.addEventListener("click", () => primeAudioOnUserGesture(), { once: true });

syncOpen();
startTicking();
render();
