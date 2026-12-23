import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import {
  ArrowLeft,
  Building2,
  GitBranch,
  Pencil,
  Calendar,
  User,
  ListChecks,
  CheckCircle2,
  Clock3,
  AlertTriangle,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getCustomerSelectOptions } from "@/lib/customers";
import { getAssignableEmployees, getProjectById } from "@/lib/projects";
import { isProjectOverdue } from "@/lib/project-progress";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";
import { ProjectMembersPanel } from "@/components/admin/projects/ProjectMembersPanel";
import { ProjectControlsPanel } from "@/components/admin/projects/ProjectControlsPanel";
import { AssignProjectCustomerBox } from "@/components/admin/projects/AssignProjectCustomerBox";
import { AdminProjectCollaborationBar } from "@/components/admin/projects/AdminProjectCollaborationBar";
import { getThreadedComments } from "@/lib/collaboration";

export const metadata: Metadata = {
  title: "Project Details — Admin | ProjectFlow",
  description:
    "View project overview, progress, members, tasks, activity, and comments.",
};

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

function toDateInputValue(date: Date | null): string {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

async function ProjectDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;

  const [detail, assignableEmployees, assignableCustomers, threadedComments] =
    await Promise.all([
      getProjectById(id, { id: admin.id, role: admin.role }),
      getAssignableEmployees(),
      getCustomerSelectOptions(),
      getThreadedComments("project", id),
    ]);

  if (!detail) {
    notFound();
  }

  const { project, taskSummary, tasks, activities } = detail;
  const overdue = isProjectOverdue(project.deadline, project.status);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/projects"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Projects
        </Link>

        <Link
          href={`/admin/projects/${project.id}/edit`}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit Project
        </Link>
      </div>

      {/* Overview & Progress Card */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {project.name}
              </h2>
              <ProjectStatusBadge status={project.status} />
              {overdue && (
                <span className="inline-flex items-center gap-1 rounded-full border border-destructive/35 bg-destructive/12 px-2.5 py-0.5 text-xs font-semibold text-destructive">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Deadline Passed
                </span>
              )}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">
              {project.description ?? "No project description provided."}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Manager: {project.createdBy.name ?? project.createdBy.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                Start: {formatDate(project.startDate)}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 ${
                  overdue ? "font-semibold text-destructive" : ""
                }`}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Deadline: {formatDate(project.deadline)}
              </span>
            </div>

            {project.customer ? (
              <div className="mt-4 space-y-2 rounded-xl border border-border bg-background/70 px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Building2
                      className="h-4 w-4 text-accent"
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-muted-foreground">
                      Customer:
                    </span>
                    <span className="rounded border border-accent/45 bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                      {project.customer.customerCode}
                    </span>
                    <Link
                      href={`/admin/customers/${project.customer.id}`}
                      className="font-bold text-foreground hover:text-accent hover:underline"
                    >
                      {project.customer.name}
                    </Link>
                    <span className="text-muted-foreground">
                      · {project.customer.email}
                    </span>
                    {project.branch && (
                      <Link
                        href={`/admin/customers/${project.customer.id}/branches/${project.branch.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2 py-0.5 text-[11px] font-semibold text-foreground hover:border-accent hover:text-accent"
                      >
                        <GitBranch
                          className="h-3 w-3 text-accent"
                          aria-hidden="true"
                        />
                        <span>
                          {project.branch.branchCode} ·{" "}
                          {project.branch.parentBranch
                            ? `${project.branch.parentBranch.name} → ${project.branch.name}`
                            : project.branch.name}
                          {project.branch.city
                            ? ` (${project.branch.city})`
                            : ""}
                        </span>
                      </Link>
                    )}
                  </div>
                  <Link
                    href={`/admin/customers/${project.customer.id}`}
                    className="font-semibold text-accent hover:underline"
                  >
                    View Customer
                  </Link>
                </div>
                {project.branch?.story && (
                  <p className="border-t border-border/70 pt-2 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Branch Story:
                    </span>{" "}
                    {project.branch.story}
                  </p>
                )}
              </div>
            ) : (
              <AssignProjectCustomerBox
                projectId={project.id}
                customers={assignableCustomers}
              />
            )}
          </div>
        </div>
      </section>

      {/* Task Summary Strip */}
      <section aria-label="Task Summary">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Total Tasks</span>
              <ListChecks className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {taskSummary.total}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>To Do</span>
              <Clock3 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {taskSummary.todo}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>In Progress / Review</span>
              <Clock3 className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {taskSummary.inProgress + taskSummary.inReview}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Completed</span>
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-success">
              {taskSummary.done}
            </p>
          </div>

          <div className="col-span-2 rounded-2xl border border-border bg-white p-4 shadow-xs lg:col-span-1">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Overdue</span>
              <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-destructive">
              {taskSummary.overdue}
            </p>
          </div>
        </div>
      </section>

      {/* Controls & Members */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ProjectControlsPanel
          projectId={project.id}
          currentStatus={project.status}
          currentDeadlineInput={toDateInputValue(project.deadline)}
        />
        <ProjectMembersPanel
          projectId={project.id}
          members={project.members}
          availableEmployees={assignableEmployees}
        />
      </div>

      {/* Task List */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-foreground">
            Project Tasks ({tasks.length})
          </h3>
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/tasks/new?projectId=${project.id}`}
              className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-accent/20"
            >
              + Create Task
            </Link>
            <Link
              href="/admin/tasks"
              className="text-xs font-semibold text-accent hover:text-foreground"
            >
              All Tasks
            </Link>
          </div>
        </div>

        {tasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center">
            <ListChecks className="mx-auto h-6 w-6 text-accent" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-foreground">
              No tasks created for this project yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Tasks assigned to this project will appear here and automatically
              update the project completion percentage.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 pr-3">Sl. No.</th>
                  <th className="px-3 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Assignee</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="py-2.5 pl-3">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tasks.map((task, idx) => (
                  <tr key={task.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3 font-semibold text-foreground">
                      <Link href={`/admin/tasks/${task.id}`} className="hover:text-accent">
                        <span className="mr-1.5 font-mono text-[10px] text-muted-foreground">
                          {task.issueKey}
                        </span>
                        {task.title}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {task.assigneeName ?? "Unassigned"}
                    </td>
                    <td className="px-3 py-3 font-mono text-foreground/85">
                      {task.priority}
                    </td>
                    <td className="px-3 py-3 font-mono text-foreground">
                      {task.status}
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-between gap-2 text-muted-foreground">
                        <span>{formatDate(task.dueDate)}</span>
                        <Link
                          href={`/admin/tasks/${task.id}`}
                          className="rounded border border-border bg-background px-2 py-0.5 text-[10px] font-semibold text-foreground hover:border-accent hover:text-accent"
                        >
                          Manage / Subtasks
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Activity & Comments */}
      <AdminProjectCollaborationBar
        projectId={project.id}
        currentUserRole={admin.role}
        projectMembers={project.members}
        comments={threadedComments}
        activities={activities.map((item) => ({
          id: item.id,
          category: item.category,
          action: item.action,
          actorName: item.actorName,
          createdAt: item.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}

export default function ProjectDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-32 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <ProjectDetailContent paramsPromise={params} />
    </Suspense>
  );
}
