import type { ProjectStatus } from "@prisma/client";

/**
 * Calculates project completion percentage from actual task counts.
 * Formula: Completed tasks / Total tasks × 100 (safely returns 0 when totalTasks <= 0).
 */
export function calculateProjectCompletion(
  completedTasks: number,
  totalTasks: number
): number {
  if (!Number.isFinite(totalTasks) || totalTasks <= 0) {
    return 0;
  }
  if (!Number.isFinite(completedTasks) || completedTasks <= 0) {
    return 0;
  }
  const percentage = Math.round((completedTasks / totalTasks) * 100);
  return Math.max(0, Math.min(100, percentage));
}

/**
 * Determines whether a project deadline has passed while the project is still open.
 */
export function isProjectOverdue(
  deadline: Date | string | null,
  status: ProjectStatus
): boolean {
  if (!deadline || status === "COMPLETED" || status === "ARCHIVED") {
    return false;
  }
  const due = typeof deadline === "string" ? new Date(deadline) : deadline;
  return due.getTime() < Date.now();
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  PLANNING: {
    label: "Planning",
    badgeClass: "border-border bg-secondary text-muted-foreground",
    dotClass: "bg-muted-foreground",
  },
  ACTIVE: {
    label: "Active",
    badgeClass: "border-accent/40 bg-accent/15 text-foreground",
    dotClass: "bg-accent",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badgeClass: "border-accent/50 bg-secondary text-foreground",
    dotClass: "bg-accent",
  },
  ON_HOLD: {
    label: "On Hold",
    badgeClass: "border-warning/40 bg-warning/15 text-foreground",
    dotClass: "bg-warning",
  },
  COMPLETED: {
    label: "Completed",
    badgeClass: "border-success/35 bg-success/12 text-success",
    dotClass: "bg-success",
  },
  ARCHIVED: {
    label: "Archived",
    badgeClass: "border-border bg-secondary/70 text-muted-foreground",
    dotClass: "bg-muted-foreground",
  },
};
