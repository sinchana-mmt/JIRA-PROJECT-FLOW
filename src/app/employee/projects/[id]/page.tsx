import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { ArrowLeft, Building2, Calendar, GitBranch, Users, ListChecks } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getProjectById } from "@/lib/projects";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";
import { ProjectCommentsSection } from "@/components/collaboration/ProjectCommentsSection";
import { getThreadedComments } from "@/lib/collaboration";
import { UserAvatar } from "@/components/UserAvatar";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";

export const metadata: Metadata = {
  title: "Project Details — Employee | ProjectFlow",
};

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

async function EmployeeProjectDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const { id } = await paramsPromise;

  const [detail, threadedComments] = await Promise.all([
    getProjectById(id, {
      id: employee.id,
      role: employee.role,
    }),
    getThreadedComments("project", id),
  ]);

  if (!detail) {
    notFound();
  }

  const { project, taskSummary, tasks } = detail;

  return (
    <div className="space-y-6">
      <Link
        href="/employee/projects"
        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to My Projects
      </Link>

      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold text-foreground">
                {project.name}
              </h2>
              <ProjectStatusBadge status={project.status} />
            </div>
            <p className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap">
              {project.description ?? "No description provided."}
            </p>
            <div className="mt-4 flex flex-wrap gap-5 text-xs text-muted-foreground">
              {project.customer && (
                <Link
                  href={`/employee/customers/${project.customer.id}`}
                  className="inline-flex items-center gap-1.5 font-medium text-foreground/85 hover:text-accent"
                >
                  <Building2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Customer: {project.customer.name}
                </Link>
              )}
              {project.customer && project.branch && (
                <Link
                  href={`/employee/customers/${project.customer.id}/branches/${project.branch.id}`}
                  className="inline-flex items-center gap-1.5 font-medium text-foreground/85 hover:text-accent"
                >
                  <GitBranch className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Branch: {project.branch.branchCode} · {project.branch.name}
                </Link>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                Deadline: {formatDate(project.deadline)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                {project.members.length} team members
              </span>
            </div>
          </div>

          <div className="w-full rounded-xl border border-border bg-secondary p-4 lg:w-64">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-mono text-foreground">
                {taskSummary.completionPercentage}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${taskSummary.completionPercentage}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {taskSummary.done} of {taskSummary.total} tasks completed
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <ListChecks className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h3 className="text-base font-bold text-foreground">
              Project Tasks ({tasks.length})
            </h3>
          </div>

          {tasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              No tasks in this project yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/employee/tasks/${task.id}`}
                      className="font-semibold text-foreground hover:text-accent"
                    >
                      {task.title}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Assignee: {task.assigneeName ?? "Unassigned"} • Due{" "}
                      {formatDate(task.dueDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <TaskPriorityBadge priority={task.priority} />
                    <TaskStatusBadge status={task.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="mb-4 text-base font-bold text-foreground">
            Team Members ({project.members.length})
          </h3>
          <ul className="space-y-2.5">
            {project.members.map((member) => (
              <li key={member.id} className="flex items-center gap-2.5">
                <UserAvatar
                  name={member.name}
                  email={member.email}
                  image={member.image}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {member.name ?? member.email}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {member.email}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div>
        <ProjectCommentsSection
          projectId={project.id}
          currentUserRole={employee.role}
          comments={threadedComments}
        />
      </div>
    </div>
  );
}

export default function EmployeeProjectDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EmployeeProjectDetailContent paramsPromise={params} />
    </Suspense>
  );
}
