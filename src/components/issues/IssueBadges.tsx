import type { IssuePriority, IssueStatus, IssueType } from "@prisma/client";

const TYPE_META: Record<IssueType, { label: string; cls: string }> = {
  BLOCKER: {
    label: "Project Blocker",
    cls: "border-destructive/35 bg-destructive/12 text-destructive",
  },
  TECHNICAL_ISSUE: {
    label: "Technical Issue",
    cls: "border-warning/45 bg-warning/15 text-foreground",
  },
  TASK_DELAY: {
    label: "Task Delay",
    cls: "border-warning/45 bg-warning/15 text-foreground",
  },
  REQUIREMENT_CLARIFICATION: {
    label: "Clarification",
    cls: "border-accent/40 bg-secondary text-foreground",
  },
  FOLLOW_UP: {
    label: "Follow-up",
    cls: "border-border bg-secondary text-foreground/85",
  },
  OTHER: {
    label: "Other",
    cls: "border-border bg-background text-muted-foreground",
  },
};

const PRIORITY_META: Record<IssuePriority, { label: string; cls: string }> = {
  LOW: {
    label: "Low",
    cls: "border-border bg-background text-muted-foreground",
  },
  MEDIUM: {
    label: "Medium",
    cls: "border-accent/40 bg-secondary text-foreground",
  },
  HIGH: {
    label: "High",
    cls: "border-warning/45 bg-warning/15 text-foreground",
  },
  CRITICAL: {
    label: "Critical",
    cls: "border-destructive/45 bg-destructive text-white",
  },
};

const STATUS_META: Record<IssueStatus, { label: string; cls: string }> = {
  OPEN: {
    label: "Open",
    cls: "border-border bg-background text-foreground",
  },
  ASSIGNED: {
    label: "Assigned",
    cls: "border-accent/40 bg-secondary text-foreground",
  },
  IN_PROGRESS: {
    label: "In Progress",
    cls: "border-accent/55 bg-accent/15 text-foreground",
  },
  WAITING_FOR_EMPLOYEE: {
    label: "Waiting for Employee",
    cls: "border-warning/45 bg-warning/15 text-foreground",
  },
  RESOLVED: {
    label: "Resolved",
    cls: "border-success/40 bg-success/15 text-success",
  },
  READY_FOR_REVIEW: {
    label: "Ready for Review",
    cls: "border-warning/45 bg-warning/15 text-foreground",
  },
  CHANGES_REQUESTED: {
    label: "Changes Requested",
    cls: "border-destructive/35 bg-destructive/12 text-destructive",
  },
  VERIFIED: {
    label: "Verified",
    cls: "border-success/45 bg-success/15 text-success",
  },
  CLOSED: {
    label: "Closed",
    cls: "border-border bg-secondary/70 text-muted-foreground",
  },
};

export function IssueTypeBadge({ issueType }: { issueType: IssueType }) {
  const meta = TYPE_META[issueType];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
}

export function IssuePriorityBadge({ priority }: { priority: IssuePriority }) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
}

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
}

export function BugStatusBadge({
  status,
  reviewDecision,
}: {
  status: IssueStatus;
  reviewDecision?: string | null;
}) {
  const effectiveStatus =
    status === "IN_PROGRESS" && reviewDecision === "CHANGES_REQUESTED"
      ? "CHANGES_REQUESTED"
      : status;
  const meta = STATUS_META[effectiveStatus];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
    >
      {effectiveStatus === "CHANGES_REQUESTED" && status === "IN_PROGRESS"
        ? "In Progress (Changes Requested)"
        : meta.label}
    </span>
  );
}
