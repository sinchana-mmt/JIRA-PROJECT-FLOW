import type { TaskPriority, TaskStatus } from "@prisma/client";

/**
 * Formats an integer sequence number into a canonical ProjectFlow issue key (e.g. PF-001).
 */
export function formatIssueKey(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `PF-${String(safeSeq).padStart(3, "0")}`;
}

/**
 * Parses comma-separated optional task labels into a deduplicated, trimmed list.
 */
export function parseLabelsInput(raw: string): string[] {
  const parts = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .map((item) => item.slice(0, 24));
  return Array.from(new Set(parts)).slice(0, 10);
}

/**
 * Checks whether a task is past its due date and not yet marked DONE.
 */
export function isTaskOverdue(
  dueDate: Date | string | null,
  status: TaskStatus
): boolean {
  if (!dueDate || status === "DONE") {
    return false;
  }
  const due = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  return due.getTime() < Date.now();
}

/**
 * Enforces the employee task workflow:
 * Employees may move tasks across To Do, In Progress, and In Review
 * (including one-click checkbox submission to In Review),
 * but cannot self-approve to DONE.
 */
export function canEmployeeTransitionStatus(
  current: TaskStatus,
  next: TaskStatus
): boolean {
  if (current === "TODO" && (next === "IN_PROGRESS" || next === "IN_REVIEW")) {
    return true;
  }
  if (current === "IN_PROGRESS" && next === "IN_REVIEW") {
    return true;
  }
  if (current === "IN_REVIEW" && next === "IN_PROGRESS") {
    return true;
  }
  return false;
}

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  TODO: {
    label: "To Do",
    badgeClass: "border-border bg-secondary text-muted-foreground",
    dotClass: "bg-muted-foreground",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badgeClass: "border-primary/25 bg-primary/8 text-foreground",
    dotClass: "bg-primary",
  },
  IN_REVIEW: {
    label: "In Review",
    badgeClass: "border-accent/45 bg-accent/18 text-foreground",
    dotClass: "bg-accent",
  },
  DONE: {
    label: "Done",
    badgeClass: "border-success/35 bg-success/12 text-success",
    dotClass: "bg-success",
  },
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeClass: string }
> = {
  LOW: {
    label: "Low",
    badgeClass: "border-border bg-secondary text-muted-foreground",
  },
  MEDIUM: {
    label: "Medium",
    badgeClass: "border-border bg-card text-foreground",
  },
  HIGH: {
    label: "High",
    badgeClass: "border-warning/45 bg-warning/18 text-foreground",
  },
  URGENT: {
    label: "Urgent",
    badgeClass: "border-destructive/35 bg-destructive/12 text-destructive",
  },
};
