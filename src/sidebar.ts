import { dueLabel, summarize, type ProblemStatus } from "./progress";
import type { AppState } from "./types";

const OPEN_KEY = "blind75.sidebarOpen";

const STATUSES: { status: ProblemStatus; label: string }[] = [
  { status: "mastered", label: "Mastered" },
  { status: "reviewing", label: "Reviewing" },
  { status: "learning", label: "Learning" },
  { status: "new", label: "Not started" },
];

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * Mounts the progress sidebar on <body>, outside #app, because #app is rebuilt
 * on every timer tick. Returns an update function that skips unchanged state.
 */
export function mountSidebar(): (state: AppState, today: string) => void {
  const toggle = el("button", "secondary sidebar-toggle");
  toggle.type = "button";
  toggle.setAttribute("aria-controls", "progress-sidebar");

  const sidebar = el("aside", "sidebar");
  sidebar.id = "progress-sidebar";
  sidebar.setAttribute("aria-label", "Progress");
  const content = el("div");
  sidebar.append(el("h2", "", "Progress"), content);
  document.body.append(toggle, sidebar);

  function setOpen(open: boolean): void {
    sidebar.hidden = !open;
    document.body.classList.toggle("sidebar-open", open);
    toggle.textContent = open ? "Close" : "Progress";
    toggle.setAttribute("aria-expanded", String(open));
    localStorage.setItem(OPEN_KEY, String(open));
  }

  toggle.addEventListener("click", () => setOpen(Boolean(sidebar.hidden)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sidebar.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
  setOpen(localStorage.getItem(OPEN_KEY) === "true");

  let lastState: AppState | null = null;
  let lastToday = "";
  return (state, today) => {
    if (state === lastState && today === lastToday) return;
    lastState = state;
    lastToday = today;
    content.replaceChildren(...buildContent(state, today));
  };
}

function buildContent(state: AppState, today: string): HTMLElement[] {
  const s = summarize(state, today);

  const headline = el("p", "progress-headline");
  headline.append(el("strong", "", String(s.attempted)), ` of ${s.total} attempted`);

  const bar = el("div", "progress-bar");
  bar.setAttribute("aria-hidden", "true");
  const legend = el("ul", "progress-legend");
  for (const { status, label } of STATUSES) {
    const count = s.counts[status];
    if (count > 0 && status !== "new") {
      const segment = el("span", `status-${status}`);
      segment.style.width = `${(count / s.total) * 100}%`;
      bar.append(segment);
    }
    const item = el("li");
    item.append(el("span", `dot status-${status}`), label, el("strong", "", String(count)));
    legend.append(item);
  }

  const stats = el("dl", "progress-stats");
  const queue = s.queueTotal > 0 ? `${s.queueDone} of ${s.queueTotal} done` : "Empty";
  for (const [term, value] of [
    ["Current queue", queue],
    ["Reviews due now", String(s.dueNow)],
    ["Due in the next 7 days", String(s.dueNextWeek)],
  ]) {
    stats.append(el("dt", "", term), el("dd", "", value));
  }

  const list = el("ul", "progress-list");
  for (const { problem, status, dueOn } of s.rows) {
    const label = STATUSES.find((x) => x.status === status)!.label;
    const link = el("a", "", problem.title);
    link.href = problem.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const dot = el("span", `dot status-${status}`);
    dot.title = label;
    dot.setAttribute("role", "img");
    dot.setAttribute("aria-label", label);
    const item = el("li");
    item.append(dot, link, el("span", "due", dueLabel(dueOn, today)));
    list.append(item);
  }

  return [
    headline,
    bar,
    legend,
    el("p", "hint", "Mastered means four passes in a row."),
    stats,
    el("h3", "", "All problems"),
    list,
  ];
}
