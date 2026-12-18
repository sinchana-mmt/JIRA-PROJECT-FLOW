"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Search, CheckSquare, Eye } from "lucide-react";
import type { EmployeeTaskItem } from "@/lib/employee-portal";
import type {
  TaskDueFilter,
  TaskPriorityFilter,
  TaskStatusFilter,
} from "@/lib/tasks";
import { isTaskOverdue } from "@/lib/task-utils";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";

interface EmployeeTasksClientProps {
  tasks: EmployeeTaskItem[];
  projects: Array<{ id: string; name: string }>;
  initialQuery: string;
  initialProjectId: string;
  initialPriority: TaskPriorityFilter;
  initialStatus: TaskStatusFilter;
  initialDueFilter: TaskDueFilter;
}

function formatDate(date: Date | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

/**
 * Filterable list of tasks assigned to the logged-in employee.
 */
export function EmployeeTasksClient({
  tasks,
  projects,
  initialQuery,
  initialProjectId,
  initialPriority,
  initialStatus,
  initialDueFilter,
}: EmployeeTasksClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);

  const updateUrl = (overrides: {
    q?: string;
    projectId?: string;
    priority?: TaskPriorityFilter;
    status?: TaskStatusFilter;
    due?: TaskDueFilter;
  }) => {
    const next = new URLSearchParams();
    const q = overrides.q !== undefined ? overrides.q.trim() : initialQuery;
    const projectId = overrides.projectId ?? initialProjectId;
    const priority = overrides.priority ?? initialPriority;
    const status = overrides.status ?? initialStatus;
    const due = overrides.due ?? initialDueFilter;

    if (q) next.set("q", q);
    if (projectId && projectId !== "all") next.set("projectId", projectId);
    if (priority !== "all") next.set("priority", priority);
    if (status !== "all") next.set("status", status);
    if (due !== "all") next.set("due", due);

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const hasFilters =
    Boolean(initialQuery) ||
    initialProjectId !== "all" ||
    initialPriority !== "all" ||
    initialStatus !== "all" ||
    initialDueFilter !== "all";

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUrl({ q: searchInput });
            }}
            className="flex flex-1 gap-2 max-w-md"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search my tasks by title..."
                aria-label="Search my tasks"
                className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Search
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter by status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({ status: e.target.value as TaskStatusFilter })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="DONE">Done</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={initialPriority}
            onChange={(e) =>
              updateUrl({ priority: e.target.value as TaskPriorityFilter })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>

          <select
            aria-label="Filter by project"
            value={initialProjectId}
            onChange={(e) => updateUrl({ projectId: e.target.value })}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by due date"
            value={initialDueFilter}
            onChange={(e) =>
              updateUrl({ due: e.target.value as TaskDueFilter })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Due Dates</option>
            <option value="overdue">Overdue</option>
            <option value="due_today">Due Today</option>
            <option value="due_this_week">Due This Week</option>
            <option value="no_due_date">No Due Date</option>
          </select>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <CheckSquare className="h-8 w-8 text-accent" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-foreground">
            {hasFilters ? "No tasks match your filters" : "No tasks assigned yet"}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {hasFilters
              ? "Reset your filters to see all assigned tasks."
              : "Tasks assigned to you by an administrator will appear here."}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push(pathname);
              }}
              className="mt-4 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3.5">Sl. No.</th>
                  <th className="px-4 py-3.5">Task Name</th>
                  <th className="px-4 py-3.5">Project</th>
                  <th className="px-4 py-3.5">Priority</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Deadline</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tasks.map((task, idx) => {
                  const overdue = isTaskOverdue(task.dueDate, task.status);
                  return (
                    <tr key={task.id} className="hover:bg-background">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-muted-foreground">
                        {idx + 1}
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        <Link
                          href={`/employee/tasks/${task.id}`}
                          className="block truncate font-semibold text-foreground hover:text-accent"
                        >
                          {task.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        <Link
                          href={`/employee/projects/${task.project.id}`}
                          className="hover:text-accent"
                        >
                          {task.project.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <TaskPriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-4 py-3.5">
                        <TaskStatusBadge status={task.status} />
                      </td>
                      <td
                        className={`px-4 py-3.5 text-xs ${
                          overdue
                            ? "font-semibold text-destructive"
                            : "text-muted-foreground"
                        }`}
                      >
                        {formatDate(task.dueDate)}
                        {overdue ? " (Overdue)" : ""}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`/employee/tasks/${task.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
