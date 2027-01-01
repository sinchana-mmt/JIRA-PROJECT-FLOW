"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, AlertTriangle, X, ExternalLink } from "lucide-react";

export interface DeadlinePopupItem {
  id: string;
  taskName: string;
  projectName: string;
  assignedEmployee?: string;
  dueDate: string;
  priority: string;
  status: string;
  isOverdue: boolean;
}

interface UpcomingDeadlinesTriggerProps {
  deadlines: DeadlinePopupItem[];
  taskBasePath: "/admin/tasks" | "/employee/tasks";
  showAssignee?: boolean;
}

export function UpcomingDeadlinesStatTrigger({
  deadlines,
  taskBasePath,
  showAssignee = true,
}: UpcomingDeadlinesTriggerProps) {
  const [open, setOpen] = useState(false);
  const overdueCount = deadlines.filter((d) => d.isOverdue).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group flex w-full items-center justify-between gap-2 rounded-2xl border p-3.5 text-left shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
          overdueCount > 0
            ? "border-destructive/40 bg-destructive/5 hover:border-destructive"
            : "border-border bg-white hover:border-accent/70"
        }`}
      >
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground group-hover:text-foreground">
            Deadlines
          </p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
            {deadlines.length}
          </p>
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
            overdueCount > 0
              ? "border-destructive/35 bg-destructive/12 text-destructive"
              : "border-border bg-secondary text-accent"
          }`}
        >
          <CalendarClock className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Upcoming Deadlines"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2.5">
                <CalendarClock className="h-5 w-5 text-accent" aria-hidden="true" />
                <h2 className="text-base font-bold text-foreground">
                  Upcoming Deadlines ({deadlines.length})
                </h2>
                {overdueCount > 0 && (
                  <span className="rounded-md bg-destructive/12 px-2 py-0.5 text-[11px] font-bold text-destructive">
                    {overdueCount} Overdue
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close deadlines popup"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {deadlines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-background p-10 text-center">
                  <CalendarClock className="mx-auto h-7 w-7 text-accent" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-foreground">
                    No upcoming deadlines
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2 pr-3">Task</th>
                        <th className="px-3 py-2">Project</th>
                        {showAssignee && <th className="px-3 py-2">Assignee</th>}
                        <th className="px-3 py-2">Due Date</th>
                        <th className="px-3 py-2">Priority</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="py-2 pl-3 text-right">Open</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {deadlines.map((item) => (
                        <tr
                          key={item.id}
                          className={
                            item.isOverdue
                              ? "bg-destructive/8 hover:bg-destructive/12"
                              : "hover:bg-background"
                          }
                        >
                          <td className="py-2.5 pr-3 font-semibold text-foreground">
                            <div className="flex items-center gap-1.5">
                              {item.isOverdue && (
                                <AlertTriangle
                                  className="h-3.5 w-3.5 shrink-0 text-destructive"
                                  aria-hidden="true"
                                />
                              )}
                              <Link
                                href={`${taskBasePath}/${item.id}`}
                                onClick={() => setOpen(false)}
                                className="hover:text-accent hover:underline"
                              >
                                {item.taskName}
                              </Link>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            {item.projectName}
                          </td>
                          {showAssignee && (
                            <td className="px-3 py-2.5 text-muted-foreground">
                              {item.assignedEmployee ?? "Unassigned"}
                            </td>
                          )}
                          <td
                            className={`whitespace-nowrap px-3 py-2.5 font-mono ${
                              item.isOverdue
                                ? "font-semibold text-destructive"
                                : "text-muted-foreground"
                            }`}
                          >
                            {item.dueDate}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded border border-border bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                              {item.priority}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded border border-border bg-background px-2 py-0.5 text-[10px] font-semibold">
                              {item.status}
                            </span>
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <Link
                              href={`${taskBasePath}/${item.id}`}
                              onClick={() => setOpen(false)}
                              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                            >
                              View
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
