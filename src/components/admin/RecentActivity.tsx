import {
  Activity,
  FolderPlus,
  UserPlus,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";
import type { ActivityCategory, ActivityItem } from "@/lib/admin-dashboard";

interface RecentActivityProps {
  activities: ActivityItem[];
}

const CATEGORY_ICON_MAP: Record<
  ActivityCategory,
  { icon: LucideIcon; style: string }
> = {
  "Project created": {
    icon: FolderPlus,
    style: "bg-secondary text-accent",
  },
  "Task assigned": {
    icon: ClipboardList,
    style: "bg-secondary text-accent",
  },
  "Task status updated": {
    icon: RefreshCw,
    style: "bg-secondary text-accent",
  },
  "Employee added": {
    icon: UserPlus,
    style: "bg-secondary text-foreground",
  },
  "Comment added": {
    icon: MessageSquare,
    style: "bg-warning/15 text-warning",
  },
  "Task completed": {
    icon: CheckCircle2,
    style: "bg-success/12 text-success",
  },
};

/**
 * Workspace activity feed ready for live Activity records.
 */
export function RecentActivity({ activities }: RecentActivityProps) {
  return (
    <section
      aria-label="Recent Activity"
      className="flex flex-col rounded-2xl border border-border bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-foreground">Recent Activity</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Audit trail of workspace events and team updates
          </p>
        </div>
        <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
          {activities.length} {activities.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {activities.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent shadow-xs">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-foreground">
            No activity recorded yet
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Events such as project creation, task assignments, status updates,
            employee onboarding, comments, and task completions will stream here
            once the <code className="font-mono font-semibold">Activity</code>{" "}
            model is added to Prisma.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {activities.map((item) => {
            const config = CATEGORY_ICON_MAP[item.category] ?? {
              icon: Activity,
              style: "bg-secondary text-muted-foreground",
            };
            const Icon = config.icon;
            return (
              <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${config.style}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground/85">
                    <span className="font-semibold text-foreground">
                      {item.userName}
                    </span>{" "}
                    {item.action}
                    {item.relatedTarget && (
                      <>
                        {" "}
                        <span className="font-semibold text-foreground">
                          {item.relatedTarget}
                        </span>
                      </>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground/80">{item.occurredAt}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
