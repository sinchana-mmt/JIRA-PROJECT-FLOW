import { CalendarClock, AlertTriangle } from "lucide-react";
import type { UpcomingDeadlineItem } from "@/lib/admin-dashboard";

interface UpcomingDeadlinesProps {
  deadlines: UpcomingDeadlineItem[];
}

const PRIORITY_STYLES: Record<UpcomingDeadlineItem["priority"], string> = {
  Low: "bg-secondary text-foreground/85 border-border",
  Medium: "bg-secondary text-foreground border-border",
  High: "bg-warning/15 text-foreground border-warning/45",
  Urgent: "bg-destructive/12 text-destructive border-destructive/35",
};

const STATUS_STYLES: Record<UpcomingDeadlineItem["status"], string> = {
  "To Do": "bg-secondary text-foreground/85 border-border",
  "In Progress": "bg-secondary text-foreground border-border",
  "In Review": "bg-secondary text-foreground border-accent/45",
  Done: "bg-success/12 text-success border-success/35",
};

/**
 * Upcoming and overdue task deadlines table with clear empty state when no tasks exist.
 */
export function UpcomingDeadlines({ deadlines }: UpcomingDeadlinesProps) {
  return (
    <section
      aria-label="Upcoming Deadlines"
      className="flex flex-col rounded-2xl border border-border bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Upcoming Deadlines
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tasks due soon and overdue items requiring attention
          </p>
        </div>
        <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
          {deadlines.length} {deadlines.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {deadlines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent shadow-xs">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-foreground">
            No upcoming deadlines
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Scheduled task due dates, priorities, assignees, and overdue alerts
            will populate here once the{" "}
            <code className="font-mono font-semibold">Project</code> and{" "}
            <code className="font-mono font-semibold">Task</code> models are
            created.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="py-2.5 pr-3">Task</th>
                <th className="px-3 py-2.5">Project</th>
                <th className="px-3 py-2.5">Assignee</th>
                <th className="px-3 py-2.5">Due Date</th>
                <th className="px-3 py-2.5">Priority</th>
                <th className="py-2.5 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {deadlines.map((item) => (
                <tr
                  key={item.id}
                  className={
                    item.isOverdue ? "bg-destructive/12" : "hover:bg-background"
                  }
                >
                  <td className="py-3 pr-3 font-semibold text-foreground">
                    <div className="flex items-center gap-1.5">
                      {item.isOverdue && (
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0 text-destructive"
                          aria-label="Overdue"
                        />
                      )}
                      <span>{item.taskName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-muted-foreground">{item.projectName}</td>
                  <td className="px-3 py-3 text-muted-foreground">
                    {item.assignedEmployee}
                  </td>
                  <td
                    className={`px-3 py-3 font-mono ${
                      item.isOverdue
                        ? "font-semibold text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    {item.dueDate}
                    {item.isOverdue ? " (Overdue)" : ""}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        PRIORITY_STYLES[item.priority]
                      }`}
                    >
                      {item.priority}
                    </span>
                  </td>
                  <td className="py-3 pl-3">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        STATUS_STYLES[item.status]
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
