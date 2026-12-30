import type {
  CustomerIssuePriority,
  CustomerIssueStatus,
} from "@prisma/client";
import {
  CUSTOMER_ISSUE_PRIORITY_META,
  CUSTOMER_ISSUE_STATUS_META,
} from "@/lib/issueflow-utils";

export function CustomerIssueStatusBadge({
  status,
}: {
  status: CustomerIssueStatus;
}) {
  const meta = CUSTOMER_ISSUE_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function CustomerIssuePriorityBadge({
  priority,
}: {
  priority: CustomerIssuePriority;
}) {
  const meta = CUSTOMER_ISSUE_PRIORITY_META[priority];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
    >
      {meta.shortLabel}
    </span>
  );
}
