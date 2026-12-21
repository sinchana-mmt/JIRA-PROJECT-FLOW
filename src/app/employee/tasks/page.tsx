import { Suspense } from "react";
import type { Metadata } from "next";
import { Role, TaskPriority, TaskStatus } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { listEmployeeAssignedTasks } from "@/lib/employee-portal";
import { getStorageStatus } from "@/lib/storage";
import type {
  TaskDueFilter,
  TaskPriorityFilter,
  TaskStatusFilter,
} from "@/lib/tasks";
import { EmployeeTasksClient } from "@/components/employee/EmployeeTasksClient";

export const metadata: Metadata = {
  title: "My Tasks — Employee | ProjectFlow",
  description: "View and filter tasks assigned to you.",
};

interface EmployeeTasksSearchParams {
  q?: string;
  projectId?: string;
  priority?: string;
  status?: string;
  due?: string;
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

async function EmployeeTasksContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<EmployeeTasksSearchParams>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const params = await searchParamsPromise;

  const q = params.q?.trim() ?? "";
  const projectId = params.projectId?.trim() || "all";
  const priority = parsePriority(params.priority);
  const status = parseStatus(params.status);
  const dueFilter = parseDue(params.due);

  const result = await listEmployeeAssignedTasks({
    userId: employee.id,
    q,
    projectId,
    priority,
    status,
    dueFilter,
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          My Tasks
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tasks assigned to you across your authorized projects.
        </p>
      </div>

      <EmployeeTasksClient
        tasks={result.tasks}
        projects={result.projects}
        currentUserId={employee.id}
        currentUserRole={employee.role}
        storageStatus={getStorageStatus()}
        initialQuery={q}
        initialProjectId={projectId}
        initialPriority={priority}
        initialStatus={status}
        initialDueFilter={dueFilter}
      />
    </div>
  );
}

export default function EmployeeTasksPage({
  searchParams,
}: {
  searchParams: Promise<EmployeeTasksSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EmployeeTasksContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
