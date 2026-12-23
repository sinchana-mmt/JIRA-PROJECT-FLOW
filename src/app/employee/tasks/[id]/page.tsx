import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import {
  ArrowLeft,
  Building2,
  FolderKanban,
  GitBranch,
  Calendar,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getTaskById } from "@/lib/tasks";
import { isTaskOverdue } from "@/lib/task-utils";
import { TaskPriorityBadge } from "@/components/admin/tasks/TaskBadges";
import { EmployeeTaskWorkPanel } from "@/components/employee/EmployeeTaskWorkPanel";
import { EmployeeTaskCollaborationIcons } from "@/components/employee/EmployeeTaskCollaborationIcons";
import { StoryMainAndProgressSection } from "@/components/tasks/StoryInteractiveSection";
import { ActivityHistoryDropdown } from "@/components/shared/ActivityHistoryDropdown";
import { getAttachmentsForTarget, getThreadedComments } from "@/lib/collaboration";
import { getStorageStatus } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Task Details — Employee | ProjectFlow",
  description: "Inspect task details, comments, activity, and submit work.",
};

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

async function EmployeeTaskDetailContent({
  paramsPromise,
  searchParamsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
  searchParamsPromise: Promise<{ open?: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const [{ id }, query] = await Promise.all([paramsPromise, searchParamsPromise]);
  const initialPanel =
    query.open === "comments"
      ? "comments"
      : query.open === "attachments"
        ? "attachments"
        : null;

  const [detail, threadedComments, attachments] = await Promise.all([
    getTaskById(id, {
      id: employee.id,
      role: employee.role,
    }),
    getThreadedComments("task", id),
    getAttachmentsForTarget("task", id),
  ]);

  if (!detail) {
    notFound();
  }

  const storageStatus = getStorageStatus();
  const { task, subtasks, activities, permissions } = detail;
  const overdue = isTaskOverdue(task.dueDate, task.status);
  const isAssignee = permissions.isAssignee;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/employee/tasks"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to My Tasks
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <StoryMainAndProgressSection
            role={employee.role}
            task={{
              id: task.id,
              issueKey: task.issueKey,
              title: task.title,
              description: task.description,
              status: task.status,
              priority: task.priority,
              progress: task.progress,
              syncProgressWithSubtasks: task.syncProgressWithSubtasks,
              startDate: task.startDate,
              dueDate: task.dueDate,
              reviewNote: task.reviewNote,
              assigneeId: task.assignee?.id ?? null,
              parentTask: task.parentTask,
            }}
            projectMembers={task.project.members}
            subtasks={subtasks}
            canEditStory={permissions.canEditStory}
            overdue={overdue}
            showProgress={false}
            cardFooter={
              <EmployeeTaskCollaborationIcons
                taskId={task.id}
                currentUserId={employee.id}
                currentUserRole={employee.role}
                comments={threadedComments}
                attachments={attachments}
                storageStatus={storageStatus}
                initialPanel={initialPanel}
              />
            }
          />
        </div>

        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3.5 text-xs">
            <h3 className="text-base font-bold text-foreground">
              Story Details
            </h3>

            {task.project.customerId && task.project.customerName && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Customer
                </span>
                <Link
                  href={`/employee/customers/${task.project.customerId}`}
                  className="font-semibold text-foreground hover:text-accent"
                >
                  {task.project.customerCode
                    ? `${task.project.customerCode} · `
                    : ""}
                  {task.project.customerName}
                </Link>
              </div>
            )}

            {task.branch && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  Branch
                </span>
                {task.project.customerId ? (
                  <Link
                    href={`/employee/customers/${task.project.customerId}/branches/${task.branch.id}`}
                    className="font-semibold text-foreground hover:text-accent"
                  >
                    {task.branch.branchCode} · {task.branch.name}
                  </Link>
                ) : (
                  <span className="font-semibold text-foreground">
                    {task.branch.branchCode} · {task.branch.name}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                Project
              </span>
              <Link
                href={`/employee/projects/${task.project.id}`}
                className="font-semibold text-accent hover:underline"
              >
                {task.project.name}
              </Link>
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Assignee</span>
              <span className="font-semibold text-foreground">
                {task.assignee ? task.assignee.name ?? task.assignee.email : "Unassigned"}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Priority</span>
              <TaskPriorityBadge priority={task.priority} />
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Start Date
              </span>
              <span className="font-semibold text-foreground">
                {formatDate(task.startDate)}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Deadline
              </span>
              <span
                className={
                  overdue
                    ? "font-semibold text-destructive"
                    : "font-semibold text-foreground"
                }
              >
                {formatDate(task.dueDate)}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Reporter</span>
              <span className="font-semibold text-foreground">
                {task.createdBy.name ?? task.createdBy.email}
              </span>
            </div>
          </section>

          <EmployeeTaskWorkPanel
            taskId={task.id}
            status={task.status}
            progress={task.progress}
            syncProgressWithSubtasks={task.syncProgressWithSubtasks}
            isAssignee={isAssignee}
          />
        </div>
      </div>

      {/* Separate Expandable Activity & History Dropdown */}
      <ActivityHistoryDropdown
        entries={activities}
        emptyMessage="No Story activity recorded yet."
      />
    </div>
  );
}

export default function EmployeeTaskDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ open?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EmployeeTaskDetailContent
        paramsPromise={params}
        searchParamsPromise={searchParams}
      />
    </Suspense>
  );
}
