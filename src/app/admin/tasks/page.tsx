import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Role, TaskPriority, TaskStatus } from "@prisma/client";
import {
  PlusSquare,
  ListChecks,
  Clock3,
  Eye,
  CheckCircle2,
  AlertTriangle,
  FolderKanban,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getCustomerSelectOptions } from "@/lib/customers";
import {
  getTaskFormOptions,
  getTaskStatsSummary,
  listTasks,
  type TaskDueFilter,
  type TaskPriorityFilter,
  type TaskSortOption,
  type TaskStatusFilter,
} from "@/lib/tasks";
import { TaskDirectoryClient } from "@/components/admin/tasks/TaskDirectoryClient";

export const metadata: Metadata = {
  title: "Tasks — Admin | ProjectFlow",
  description:
    "View, filter, and track tasks created inside Projects across Customers and Branches.",
};

interface TasksSearchParams {
  q?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  assigneeId?: string;
  priority?: string;
  status?: string;
  due?: string;
  sort?: string;
  page?: string;
}

const VALID_PRIORITIES = new Set<string>(["LOW", "MEDIUM", "HIGH", "URGENT"]);
const VALID_STATUSES = new Set<string>([
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
]);

function parsePriority(v?: string): TaskPriorityFilter {
  return v && VALID_PRIORITIES.has(v) ? (v as TaskPriority) : "all";
}

function parseStatus(v?: string): TaskStatusFilter {
  return v && VALID_STATUSES.has(v) ? (v as TaskStatus) : "all";
}

function parseDue(v?: string): TaskDueFilter {
  if (
    v === "overdue" ||
    v === "due_today" ||
    v === "due_this_week" ||
    v === "no_due_date"
  ) {
    return v;
  }
  return "all";
}

function parseSort(v?: string): TaskSortOption {
  if (
    v === "oldest" ||
    v === "due_asc" ||
    v === "due_desc" ||
    v === "priority_desc" ||
    v === "key_desc"
  ) {
    return v;
  }
  return "newest";
}

async function TasksDirectoryContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<TasksSearchParams>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const params = await searchParamsPromise;

  const q = params.q?.trim() ?? "";
  const customerId = params.customerId?.trim() || "all";
  const branchId = params.branchId?.trim() || "all";
  const projectId = params.projectId?.trim() || "all";
  const assigneeId = params.assigneeId?.trim() || "all";
  const priority = parsePriority(params.priority);
  const status = parseStatus(params.status);
  const dueFilter = parseDue(params.due);
  const sort = parseSort(params.sort);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [stats, options, customers, directory] = await Promise.all([
    getTaskStatsSummary(),
    getTaskFormOptions(),
    getCustomerSelectOptions(),
    listTasks({
      q,
      customerId,
      branchId,
      projectId,
      assigneeId,
      priority,
      status,
      dueFilter,
      sort,
      page,
      pageSize: 10,
      viewer: { id: admin.id, role: admin.role },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Task Management
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tasks are created inside Projects. Open any Project to add tasks and
            subtasks, or filter across Customers, Branches, and Assignees below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/projects"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all hover:-translate-y-0.5 hover:opacity-95"
          >
            <FolderKanban className="h-4 w-4" aria-hidden="true" />
            Open Projects
          </Link>
          <Link
            href="/admin/tasks/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            <PlusSquare className="h-4 w-4 text-accent" aria-hidden="true" />
            Quick Task
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Total Tasks
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.total}
            </p>
          </div>
          <ListChecks className="h-5 w-5 text-accent" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              To Do / Progress
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.todo + stats.inProgress}
            </p>
          </div>
          <Clock3 className="h-5 w-5 text-accent" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              In Review
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.inReview}
            </p>
          </div>
          <Eye className="h-5 w-5 text-accent" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Done
            </p>
            <p className="mt-1 text-2xl font-extrabold text-success">
              {stats.done}
            </p>
          </div>
          <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
        </div>

        <div className="col-span-2 flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs lg:col-span-1">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Overdue
            </p>
            <p className="mt-1 text-2xl font-extrabold text-destructive">
              {stats.overdue}
            </p>
          </div>
          <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden="true" />
        </div>
      </div>

      <TaskDirectoryClient
        tasks={directory.tasks}
        totalCount={directory.totalCount}
        totalPages={directory.totalPages}
        currentPage={directory.currentPage}
        customers={customers}
        projects={options.projects.map((p) => ({
          id: p.id,
          name: p.name,
          customerId: p.customerId,
          branchId: p.branchId,
        }))}
        employees={options.employees}
        initialQuery={q}
        initialCustomerId={customerId}
        initialBranchId={branchId}
        initialProjectId={projectId}
        initialAssigneeId={assigneeId}
        initialPriority={priority}
        initialStatus={status}
        initialDueFilter={dueFilter}
        initialSort={sort}
      />
    </div>
  );
}

export default function AdminTasksPage({
  searchParams,
}: {
  searchParams: Promise<TasksSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-32 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <TasksDirectoryContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
