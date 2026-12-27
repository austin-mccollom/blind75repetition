import { PROBLEM_IDS } from "./problems";
import type { AppState } from "./types";
import { freshState } from "./schedule";

export const STORAGE_KEY = "blind75.v1";

export function validateState(raw: unknown): AppState {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid backup: not an object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    throw new Error("Invalid backup: unsupported version");
  }
  if (!obj.progress || typeof obj.progress !== "object") {
    throw new Error("Invalid backup: missing progress");
  }
  for (const id of Object.keys(obj.progress as object)) {
    if (!PROBLEM_IDS.has(id)) {
      throw new Error(`Invalid backup: unknown problem id ${id}`);
    }
  }
  return obj as unknown as AppState;
}

export function serializeState(state: AppState): string {
  return JSON.stringify(state);
}

export function parseState(json: string): AppState {
  return validateState(JSON.parse(json));
}

export function loadFromLocalStorage(): AppState | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return validateState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveToLocalStorage(state: AppState): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(STORAGE_KEY, serializeState(state));
}

export function loadOrFresh(): AppState {
  return loadFromLocalStorage() ?? freshState();
}
