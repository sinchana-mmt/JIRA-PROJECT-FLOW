import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import {
  ArrowLeft,
  Building2,
  Pencil,
  FolderKanban,
  GitBranch,
  User,
  Calendar,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getTaskById } from "@/lib/tasks";
import { isTaskOverdue } from "@/lib/task-utils";
import { UserAvatar } from "@/components/UserAvatar";
import { TaskControlsPanel } from "@/components/admin/tasks/TaskControlsPanel";
import { AdminStoryCollaborationIcons } from "@/components/admin/tasks/AdminStoryCollaborationIcons";
import { StoryMainAndProgressSection } from "@/components/tasks/StoryInteractiveSection";
import { ActivityHistoryDropdown } from "@/components/shared/ActivityHistoryDropdown";
import { getAttachmentsForTarget, getThreadedComments } from "@/lib/collaboration";
import { getStorageStatus } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Task Details — Admin | ProjectFlow",
  description:
    "Inspect task details, assignee, reporter, workflow controls, comments, and history.",
};

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function toDateInputValue(date: Date | null): string {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

async function TaskDetailContent({
  paramsPromise,
  searchParamsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
  searchParamsPromise: Promise<{ open?: string }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const [{ id }, query] = await Promise.all([paramsPromise, searchParamsPromise]);
  const initialPanel =
    query.open === "comments"
      ? "comments"
      : query.open === "attachments"
        ? "attachments"
        : null;

  const [detail, threadedComments, attachments] = await Promise.all([
    getTaskById(id, { id: admin.id, role: admin.role }),
    getThreadedComments("task", id),
    getAttachmentsForTarget("task", id),
  ]);
  if (!detail) {
    notFound();
  }

  const storageStatus = getStorageStatus();
  const { task, subtasks, activities, permissions } = detail;
  const overdue = isTaskOverdue(task.dueDate, task.status);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/tasks"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Tasks
        </Link>

        <Link
          href={`/admin/tasks/${task.id}/edit`}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit Task
        </Link>
      </div>

      {/* Main Task / Story Info & Metadata */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <StoryMainAndProgressSection
            role={admin.role}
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
              <AdminStoryCollaborationIcons
                taskId={task.id}
                currentUserId={admin.id}
                currentUserRole={admin.role}
                comments={threadedComments}
                attachments={attachments}
                storageStatus={storageStatus}
                initialPanel={initialPanel}
              />
            }
          />
        </div>

        {/* Right Column: Metadata, Controls, History & Activity */}
        <div className="space-y-6 lg:col-span-5">
          {/* Metadata Card */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3.5 text-xs">
            <h3 className="text-base font-bold text-foreground">Details</h3>

            {task.project.customerId && task.project.customerName && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Customer
                </span>
                <Link
                  href={`/admin/customers/${task.project.customerId}`}
                  className="font-semibold text-foreground hover:text-accent"
                >
                  {task.project.customerCode
                    ? `${task.project.customerCode} · `
                    : ""}
                  {task.project.customerName}
                </Link>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                Project
              </span>
              <Link
                href={`/admin/projects/${task.project.id}`}
                className="font-semibold text-accent hover:underline"
              >
                {task.project.name}
              </Link>
            </div>

            {task.branch && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  Customer Branch
                </span>
                {task.project.customerId ? (
                  <Link
                    href={`/admin/customers/${task.project.customerId}/branches/${task.branch.id}`}
                    className="font-semibold text-foreground hover:text-accent"
                  >
                    {task.branch.branchCode} ·{" "}
                    {task.branch.parentBranch
                      ? `${task.branch.parentBranch.name} → ${task.branch.name}`
                      : task.branch.name}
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
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                Assignee
              </span>
              {task.assignee ? (
                <Link
                  href={`/admin/employees/${task.assignee.id}`}
                  className="flex items-center gap-2 font-semibold text-foreground hover:text-accent"
                >
                  <UserAvatar
                    name={task.assignee.name}
                    email={task.assignee.email}
                    image={task.assignee.image}
                    size="sm"
                  />
                  <span>{task.assignee.name ?? task.assignee.email}</span>
                </Link>
              ) : (
                <span className="text-muted-foreground/80">Unassigned</span>
              )}
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Reporter</span>
              <span className="font-semibold text-foreground">
                {task.createdBy.name ?? task.createdBy.email}
              </span>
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
              <span className="text-muted-foreground">Created</span>
              <span className="text-foreground/85">
                {formatDateTime(task.createdAt)}
              </span>
            </div>
          </section>

          {/* Admin Controls + Review */}
          <TaskControlsPanel
            taskId={task.id}
            issueKey={task.issueKey}
            title={task.title}
            currentStatus={task.status}
            currentPriority={task.priority}
            currentAssigneeId={task.assignee?.id ?? ""}
            currentDueDateInput={toDateInputValue(task.dueDate)}
            projectMembers={task.project.members}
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

export default function TaskDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ open?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <TaskDetailContent
        paramsPromise={params}
        searchParamsPromise={searchParams}
      />
    </Suspense>
  );
}
