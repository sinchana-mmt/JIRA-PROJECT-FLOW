"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
  Eye,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  PlusSquare,
  AlertTriangle,
  Loader2,
  X,
} from "lucide-react";
import type { TaskPriority, TaskStatus } from "@prisma/client";
import type {
  TaskDueFilter,
  TaskPriorityFilter,
  TaskSortOption,
  TaskStatusFilter,
  TaskSummaryItem,
} from "@/lib/tasks";
import type { CustomerSelectOption } from "@/lib/customers";
import { isTaskOverdue } from "@/lib/task-utils";
import {
  changeTaskPriorityAction,
  changeTaskStatusAction,
  deleteTaskAction,
} from "@/app/actions/tasks";
import { UserAvatar } from "@/components/UserAvatar";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";

interface TaskDirectoryClientProps {
  tasks: TaskSummaryItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  customers: CustomerSelectOption[];
  projects: Array<{
    id: string;
    name: string;
    customerId: string | null;
    branchId: string | null;
  }>;
  employees: Array<{ id: string; name: string | null; email: string }>;
  initialQuery: string;
  initialCustomerId: string;
  initialBranchId: string;
  initialProjectId: string;
  initialAssigneeId: string;
  initialPriority: TaskPriorityFilter;
  initialStatus: TaskStatusFilter;
  initialDueFilter: TaskDueFilter;
  initialSort: TaskSortOption;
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
 * Interactive task directory with multi-faceted search, filtering, sorting,
 * pagination, and safe delete confirmation dialog.
 */
export function TaskDirectoryClient({
  tasks,
  totalCount,
  totalPages,
  currentPage,
  customers,
  projects,
  employees,
  initialQuery,
  initialCustomerId,
  initialBranchId,
  initialProjectId,
  initialAssigneeId,
  initialPriority,
  initialStatus,
  initialDueFilter,
  initialSort,
}: TaskDirectoryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [deleteTarget, setDeleteTarget] = useState<TaskSummaryItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedCustomerObj = customers.find((c) => c.id === initialCustomerId);
  const availableBranches = selectedCustomerObj
    ? selectedCustomerObj.branches
    : customers.flatMap((c) =>
        c.branches.map((b) => ({
          ...b,
          name: `${c.name} → ${b.name}`,
        }))
      );

  const availableProjects = projects.filter((p) => {
    if (initialCustomerId !== "all" && p.customerId !== initialCustomerId) {
      return false;
    }
    if (initialBranchId !== "all" && p.branchId !== initialBranchId) {
      return false;
    }
    return true;
  });

  const updateUrl = (overrides: {
    q?: string;
    customerId?: string;
    branchId?: string;
    projectId?: string;
    assigneeId?: string;
    priority?: TaskPriorityFilter;
    status?: TaskStatusFilter;
    due?: TaskDueFilter;
    sort?: TaskSortOption;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const q = overrides.q !== undefined ? overrides.q.trim() : initialQuery;
    const customerId =
      overrides.customerId !== undefined ? overrides.customerId : initialCustomerId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : initialBranchId;
    const projectId = overrides.projectId ?? initialProjectId;
    const assigneeId = overrides.assigneeId ?? initialAssigneeId;
    const priority = overrides.priority ?? initialPriority;
    const status = overrides.status ?? initialStatus;
    const due = overrides.due ?? initialDueFilter;
    const sort = overrides.sort ?? initialSort;
    const page = overrides.page ?? 1;

    if (q) next.set("q", q);
    if (customerId && customerId !== "all") next.set("customerId", customerId);
    if (branchId && branchId !== "all") next.set("branchId", branchId);
    if (projectId && projectId !== "all") next.set("projectId", projectId);
    if (assigneeId && assigneeId !== "all") next.set("assigneeId", assigneeId);
    if (priority !== "all") next.set("priority", priority);
    if (status !== "all") next.set("status", status);
    if (due !== "all") next.set("due", due);
    if (sort !== "newest") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const hasActiveFilters =
    Boolean(initialQuery) ||
    initialCustomerId !== "all" ||
    initialBranchId !== "all" ||
    initialProjectId !== "all" ||
    initialAssigneeId !== "all" ||
    initialPriority !== "all" ||
    initialStatus !== "all" ||
    initialDueFilter !== "all";

  const handleInlinePriority = (taskId: string, priority: TaskPriority) => {
    setRowError(null);
    startTransition(async () => {
      const res = await changeTaskPriorityAction(taskId, priority);
      if (!res.success) {
        setRowError(res.error ?? "Unable to update task priority.");
        return;
      }
      router.refresh();
    });
  };

  const handleInlineStatus = (taskId: string, status: TaskStatus) => {
    setRowError(null);
    startTransition(async () => {
      const res = await changeTaskStatusAction(taskId, status);
      if (!res.success) {
        setRowError(res.error ?? "Unable to update task status.");
        return;
      }
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    startTransition(async () => {
      const res = await deleteTaskAction(deleteTarget.id);
      if (!res.success) {
        setDeleteError(res.error ?? "Unable to delete task.");
        return;
      }
      setDeleteTarget(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Toolbar */}
      <div className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUrl({ q: searchInput, page: 1 });
            }}
            className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search tasks by title..."
                aria-label="Search tasks"
                className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Search
            </button>
          </form>

          <select
            aria-label="Sort tasks"
            value={initialSort}
            onChange={(e) =>
              updateUrl({ sort: e.target.value as TaskSortOption, page: 1 })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="newest">Newest Created</option>
            <option value="oldest">Oldest Created</option>
            <option value="due_asc">Nearest Due Date</option>
            <option value="due_desc">Farthest Due Date</option>
            <option value="priority_desc">Highest Priority</option>
          </select>
        </div>

        {/* Customer, Branch, Project & Task Filter Dropdowns */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <select
            aria-label="Filter by customer"
            value={initialCustomerId}
            onChange={(e) =>
              updateUrl({
                customerId: e.target.value,
                branchId: "all",
                projectId: "all",
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:bg-white focus:outline-none"
          >
            <option value="all">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.customerCode} · {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by branch"
            value={initialBranchId}
            disabled={availableBranches.length === 0}
            onChange={(e) =>
              updateUrl({
                branchId: e.target.value,
                projectId: "all",
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:bg-white focus:outline-none disabled:opacity-55"
          >
            <option value="all">All Branches</option>
            {availableBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.branchCode} · {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by project"
            value={initialProjectId}
            onChange={(e) =>
              updateUrl({ projectId: e.target.value, page: 1 })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:bg-white focus:outline-none"
          >
            <option value="all">All Projects</option>
            {availableProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <SearchableEmployeeSelect
            options={employees}
            value={initialAssigneeId === "all" ? "" : initialAssigneeId}
            onChange={(next) =>
              updateUrl({ assigneeId: next || "all", page: 1 })
            }
            placeholder="All Employees"
            emptyLabel="All Employees"
          />

          <select
            aria-label="Filter by priority"
            value={initialPriority}
            onChange={(e) =>
              updateUrl({
                priority: e.target.value as TaskPriorityFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:bg-white focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>

          <select
            aria-label="Filter by status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({ status: e.target.value as TaskStatusFilter, page: 1 })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:bg-white focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="DONE">Done</option>
          </select>

          <select
            aria-label="Filter by due date"
            value={initialDueFilter}
            onChange={(e) =>
              updateUrl({ due: e.target.value as TaskDueFilter, page: 1 })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:bg-white focus:outline-none"
          >
            <option value="all">All Due Dates</option>
            <option value="overdue">Overdue</option>
            <option value="due_today">Due Today</option>
            <option value="due_this_week">Due This Week</option>
            <option value="no_due_date">No Due Date</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-accent">
            <CheckSquare className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">
            {hasActiveFilters
              ? "No tasks match your filters"
              : "No tasks created yet"}
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            {hasActiveFilters
              ? "Try clearing your search or adjusting the project, employee, priority, status, or due date filters."
              : "Create your first task and assign deliverables to project team members."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  router.push(pathname);
                }}
                className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
              >
                Reset Filters
              </button>
            )}
            <Link
              href="/admin/tasks/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs"
            >
              <PlusSquare className="h-4 w-4" aria-hidden="true" />
              Create Task
            </Link>
          </div>
        </div>
      ) : (
        <>
          {rowError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/35 bg-destructive/12 px-4 py-2.5 text-xs text-destructive"
            >
              {rowError}
            </div>
          )}

          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3.5">Sl. No.</th>
                    <th className="px-4 py-3.5">Task Name</th>
                    <th className="px-4 py-3.5">Project</th>
                    <th className="px-4 py-3.5">Assigned Employee</th>
                    <th className="px-4 py-3.5">Priority</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Deadline</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tasks.map((task, idx) => {
                    const serialNo = (currentPage - 1) * 10 + idx + 1;
                    const overdue = isTaskOverdue(task.dueDate, task.status);
                    return (
                      <tr
                        key={task.id}
                        className="transition-colors hover:bg-background"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-muted-foreground">
                          {serialNo}
                        </td>

                        <td className="max-w-xs px-4 py-3.5">
                          <Link
                            href={`/admin/tasks/${task.id}`}
                            className="block truncate font-semibold text-foreground hover:text-accent"
                          >
                            {task.title}
                          </Link>
                          {task.labels.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {task.labels.slice(0, 3).map((label) => (
                                <span
                                  key={label}
                                  className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                                >
                                  {label}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-xs">
                          <Link
                            href={`/admin/projects/${task.project.id}`}
                            className="block font-medium text-foreground/85 hover:text-accent"
                          >
                            {task.project.name}
                          </Link>
                          {task.project.customer && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                              <Link
                                href={`/admin/customers/${task.project.customer.id}`}
                                className="hover:text-accent"
                              >
                                {task.project.customer.name}
                              </Link>
                              {task.branch && (
                                <>
                                  <span>·</span>
                                  <Link
                                    href={`/admin/customers/${task.project.customer.id}/branches/${task.branch.id}`}
                                    className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:text-accent"
                                  >
                                    {task.branch.name}
                                  </Link>
                                </>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          {task.assignee ? (
                            <div className="flex items-center gap-2">
                              <UserAvatar
                                name={task.assignee.name}
                                email={task.assignee.email}
                                image={task.assignee.image}
                                size="sm"
                              />
                              <span className="truncate text-xs text-foreground/85 max-w-[140px]">
                                {task.assignee.name ?? task.assignee.email}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground/80">
                              Unassigned
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Priority for ${task.title}`}
                            value={task.priority}
                            disabled={isPending}
                            onChange={(e) =>
                              handleInlinePriority(
                                task.id,
                                e.target.value as TaskPriority
                              )
                            }
                            className="rounded-lg border border-border bg-white px-2 py-1 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                          >
                            <option value="LOW">Low</option>
                            <option value="MEDIUM">Medium</option>
                            <option value="HIGH">High</option>
                            <option value="URGENT">Urgent</option>
                          </select>
                        </td>

                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            disabled={isPending}
                            onChange={(e) =>
                              handleInlineStatus(
                                task.id,
                                e.target.value as TaskStatus
                              )
                            }
                            className="rounded-lg border border-border bg-white px-2 py-1 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                          >
                            <option value="TODO">To Do</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="IN_REVIEW">In Review</option>
                            <option value="DONE">Done</option>
                          </select>
                        </td>

                        <td
                          className={`whitespace-nowrap px-4 py-3.5 text-xs ${
                            overdue
                              ? "font-semibold text-destructive"
                              : "text-muted-foreground"
                          }`}
                        >
                          {formatDate(task.dueDate)}
                          {overdue ? " (Overdue)" : ""}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/admin/tasks/${task.id}`}
                              title="View task details"
                              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <Link
                              href={`/admin/tasks/${task.id}/edit`}
                              title="Edit task"
                              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(task);
                              }}
                              title="Delete task"
                              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-destructive/35 hover:bg-destructive/12 hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {tasks.map((task, idx) => {
              const serialNo = (currentPage - 1) * 10 + idx + 1;
              const overdue = isTaskOverdue(task.dueDate, task.status);
              return (
                <div
                  key={task.id}
                  className="rounded-2xl border border-border bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-muted-foreground">
                        #{serialNo}
                      </span>
                      <Link
                        href={`/admin/tasks/${task.id}`}
                        className="mt-0.5 block text-sm font-bold text-foreground"
                      >
                        {task.title}
                      </Link>
                    </div>
                    <TaskStatusBadge status={task.status} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <TaskPriorityBadge priority={task.priority} />
                    <span className="text-muted-foreground">{task.project.name}</span>
                  </div>

                  <div className="mt-3 space-y-1 rounded-xl bg-background p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Assignee</span>
                      <span className="font-medium text-foreground">
                        {task.assignee
                          ? task.assignee.name ?? task.assignee.email
                          : "Unassigned"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Due</span>
                      <span
                        className={
                          overdue
                            ? "font-semibold text-destructive"
                            : "font-medium text-foreground"
                        }
                      >
                        {formatDate(task.dueDate)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-border pt-3">
                    <Link
                      href={`/admin/tasks/${task.id}`}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                    >
                      View
                    </Link>
                    <Link
                      href={`/admin/tasks/${task.id}/edit`}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(task);
                      }}
                      className="rounded-lg border border-destructive/35 bg-destructive/12 px-2.5 py-1 text-xs font-semibold text-destructive"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground shadow-xs sm:flex-row">
            <p>
              Showing page{" "}
              <span className="font-semibold text-foreground">{currentPage}</span>{" "}
              of{" "}
              <span className="font-semibold text-foreground">{totalPages}</span>{" "}
              ({totalCount} total {totalCount === 1 ? "task" : "tasks"})
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => updateUrl({ page: currentPage - 1 })}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => updateUrl({ page: currentPage + 1 })}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Safe Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={isPending ? undefined : () => setDeleteTarget(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={isPending}
              aria-label="Close dialog"
              className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground/80 hover:bg-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/12 text-destructive">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">
              Delete Task {deleteTarget.issueKey}?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deleteTarget.title}
              </span>
              ? Tasks that are submitted for review or completed cannot be
              deleted so work history stays intact.
            </p>
            {deleteError && (
              <p className="mt-3 rounded-lg bg-destructive/12 p-2.5 text-xs text-destructive">
                {deleteError}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isPending}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground/85 hover:bg-background"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white hover:bg-destructive/90 disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Deleting...
                  </>
                ) : (
                  "Confirm Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
