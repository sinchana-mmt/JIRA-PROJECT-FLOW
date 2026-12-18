import type { FollowUpStatus } from "@prisma/client";

const STATUS_CONFIG: Record<
  FollowUpStatus,
  { label: string; className: string }
> = {
  SUBMITTED: {
    label: "Submitted",
    className: "bg-secondary text-foreground ring-accent/45",
  },
  FOLLOW_UP_NEEDED: {
    label: "Follow-up Needed",
    className: "bg-warning/15 text-foreground ring-warning/45",
  },
  REVIEWED: {
    label: "Reviewed",
    className: "bg-secondary text-foreground ring-border",
  },
  RESOLVED: {
    label: "Resolved",
    className: "bg-success/12 text-success ring-success/35",
  },
};

export function FollowUpStatusBadge({ status }: { status: FollowUpStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.SUBMITTED;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
