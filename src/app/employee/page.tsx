import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import {
  FolderKanban,
  ListChecks,
  CheckCircle2,
  Clock3,
  Loader2,
  AlertTriangle,
  AlertOctagon,
  ListTodo,
  Bell,
  Activity,
  ArrowRight,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getEmployeeDashboardData } from "@/lib/employee-portal";
import {
  getNotificationHref,
  isUrgentNotificationPriority,
} from "@/lib/notifications-types";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";
import { EmployeeTaskQuickCheckbox } from "@/components/employee/EmployeeTaskQuickCheckbox";

export const metadata: Metadata = {
  title: "Employee Dashboard — ProjectFlow",
  description:
    "View your assigned projects, tasks, notifications, personal To-Do list, issues, and recent activity.",
};

function formatShortDate(date: Date | null): string {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat("en-US", {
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

async function EmployeeDashboardContent() {
  const employee = await requireRole(Role.EMPLOYEE);
  const data = await getEmployeeDashboardData(employee.id);
  const {
    stats,
    assignedProjects,
    assignedTasks,
    notifications,
    personalTodos,
    issues,
    ticketSummary,
    departmentQueueSummary,
    recentActivities,
  } = data;

  const statCards = [
    {
      label: "Assigned Projects",
      value: stats.assignedProjects,
      icon: FolderKanban,
      style: "bg-secondary text-accent border-border",
    },
    {
      label: "Total Assigned Tasks",
      value: stats.totalAssignedTasks,
      icon: ListChecks,
      style: "bg-secondary text-accent border-border",
    },
    {
      label: "Completed Tasks",
      value: stats.completedTasks,
      icon: CheckCircle2,
      style: "bg-success/12 text-success border-success/35",
    },
    {
      label: "Pending Tasks",
      value: stats.pendingTasks,
      icon: Clock3,
      style: "bg-warning/15 text-warning border-warning/45",
    },
    {
      label: "In-Progress Tasks",
      value: stats.inProgressTasks,
      icon: Loader2,
      style: "bg-secondary text-accent border-border",
    },
    {
      label: "Overdue Tasks",
      value: stats.overdueTasks,
      icon: AlertTriangle,
      style: "bg-destructive/12 text-destructive border-destructive/35",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-secondary/65 p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Employee Workspace
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Welcome back, {employee.name ?? "Team Member"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Track assigned projects and tasks, manage personal To-Do items,
            and report issues or follow-ups from one place.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            href="/employee/issues/new"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-primary/10 hover:opacity-95"
          >
            <AlertOctagon className="h-4 w-4" aria-hidden="true" />
            Raise Ticket
          </Link>
          <Link
            href="/employee/todo"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            <ListTodo className="h-4 w-4 text-accent" aria-hidden="true" />
            My To-Do
          </Link>
        </div>
      </div>

      {/* 6 Overview Metric Cards */}
      <section aria-label="Employee Task Summary">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.label}
                className="flex items-center justify-between rounded-2xl border border-border bg-white p-5 shadow-xs"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {card.label}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight text-foreground">
                    {card.value}
                  </p>
                </div>
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border ${card.style}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Assigned Projects + Assigned Tasks Table */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Assigned Projects */}
        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs xl:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground">
              Assigned Projects
            </h3>
            <Link
              href="/employee/projects"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-foreground"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {assignedProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center">
              <FolderKanban
                className="mx-auto h-6 w-6 text-accent"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-semibold text-foreground">
                No projects assigned yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Projects assigned to you by an administrator will appear here.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {assignedProjects.map((project) => (
                <li
                  key={project.id}
                  className="rounded-xl border border-border bg-background p-3.5 transition-colors hover:border-accent/60 hover:bg-white"
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/employee/projects/${project.id}`}
                      className="truncate text-sm font-bold text-foreground hover:text-accent"
                    >
                      {project.name}
                    </Link>
                    <ProjectStatusBadge status={project.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {project.completedTasks}/{project.totalTasks} tasks done · Due{" "}
                      {formatShortDate(project.deadline)}
                    </span>
                    <span className="font-mono font-bold text-accent">
                      {project.completionPercentage}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${project.completionPercentage}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Assigned Tasks List/Table */}
        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs xl:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground">
              My Assigned Tasks
            </h3>
            <Link
              href="/employee/tasks"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-foreground"
            >
              All My Tasks
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {assignedTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center">
              <ListChecks
                className="mx-auto h-6 w-6 text-accent"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-semibold text-foreground">
                No tasks assigned yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tasks assigned to you by an administrator will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-2 pr-3">Sl. No.</th>
                    <th className="px-3 py-2">Task Name</th>
                    <th className="px-3 py-2">Project</th>
                    <th className="px-3 py-2">Priority</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="py-2 pl-3">Deadline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {assignedTasks.map((task, idx) => (
                    <tr
                      key={task.id}
                      className={task.isOverdue ? "bg-destructive/10" : ""}
                    >
                      <td className="py-2.5 pr-3 font-mono font-semibold text-muted-foreground">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <EmployeeTaskQuickCheckbox
                            taskId={task.id}
                            taskTitle={task.title}
                            status={task.status}
                          />
                          <Link
                            href={`/employee/tasks/${task.id}`}
                            className={`font-semibold hover:text-accent ${
                              task.status === "DONE"
                                ? "line-through text-muted-foreground"
                                : "text-foreground"
                            }`}
                          >
                            {task.title}
                          </Link>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {task.projectName}
                      </td>
                      <td className="px-3 py-2.5">
                        <TaskPriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-3 py-2.5">
                        <TaskStatusBadge status={task.status} />
                      </td>
                      <td
                        className={`py-2.5 pl-3 font-mono ${
                          task.isOverdue
                            ? "font-semibold text-destructive"
                            : "text-muted-foreground"
                        }`}
                      >
                        {formatShortDate(task.dueDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Notifications + Personal To-Do + Issues & Follow-ups */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Notifications Summary */}
        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
              <h3 className="text-base font-bold text-foreground">
                Notifications
              </h3>
            </div>
            <Link
              href="/employee/notifications"
              className="text-xs font-semibold text-accent hover:text-foreground"
            >
              View All
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              You have no notifications yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {notifications.map((n) => {
                const urgent = isUrgentNotificationPriority(n.priority);
                return (
                  <li key={n.id}>
                    <Link
                      href={getNotificationHref(n, Role.EMPLOYEE)}
                      className={`block rounded-xl border p-3 text-xs transition-colors hover:border-accent/60 ${
                        urgent
                          ? "border-destructive/50 bg-destructive/10"
                          : n.isRead
                            ? "border-border bg-white"
                            : "border-accent/40 bg-secondary"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate font-semibold ${
                            urgent ? "text-destructive" : "text-foreground"
                          }`}
                        >
                          {n.title}
                        </span>
                        {urgent && (
                          <span className="shrink-0 rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                            {n.priority}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                        {n.message}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Personal To-Do Summary */}
        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ListTodo className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
              <h3 className="text-base font-bold text-foreground">My To-Do</h3>
            </div>
            <Link
              href="/employee/todo"
              className="text-xs font-semibold text-accent hover:text-foreground"
            >
              Manage
            </Link>
          </div>
          {personalTodos.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              No pending To-Do items.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {personalTodos.map((todo) => (
                <li
                  key={todo.id}
                  className="rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-foreground">
                      {todo.title}
                    </span>
                    <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground/85">
                      {todo.priority}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {todo.status.replaceAll("_", " ")}
                    {todo.dueDate ? ` · Due ${formatShortDate(todo.dueDate)}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Issues & Follow-ups Summary */}
        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertOctagon
                className="h-4.5 w-4.5 text-accent"
                aria-hidden="true"
              />
              <h3 className="text-base font-bold text-foreground">
                Tickets &amp; Follow-ups
              </h3>
            </div>
            <Link
              href="/employee/issues"
              className="text-xs font-semibold text-accent hover:text-foreground"
            >
              View All
            </Link>
          </div>

          <div className="mb-3 grid grid-cols-5 gap-1.5 rounded-xl border border-border bg-background p-2.5 text-center text-[10px]">
            <div>
              <p className="font-semibold text-muted-foreground">Submitted</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                {ticketSummary.submittedTotal}
              </p>
            </div>
            <div>
              <p className="font-semibold text-muted-foreground">Open</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                {ticketSummary.submittedOpen}
              </p>
            </div>
            <div>
              <p className="font-semibold text-muted-foreground">In Prog</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                {ticketSummary.submittedInProgress}
              </p>
            </div>
            <div>
              <p className="font-semibold text-warning">Waiting</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-warning">
                {ticketSummary.waitingForMyResponse}
              </p>
            </div>
            <div>
              <p className="font-semibold text-success">Resolved</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-success">
                {ticketSummary.submittedResolved}
              </p>
            </div>
          </div>

          {departmentQueueSummary && (
            <div className="mb-3 rounded-xl border border-accent/40 bg-secondary/50 p-3 text-[11px]">
              <div className="flex items-center justify-between font-bold text-foreground">
                <span>{departmentQueueSummary.departmentName} Dept Queue</span>
                <Link
                  href="/employee/issues?scope=department"
                  className="text-accent hover:underline"
                >
                  Open Queue
                </Link>
              </div>
              <p className="mt-1 text-muted-foreground">
                Dept: {departmentQueueSummary.total} · Assigned to me:{" "}
                {departmentQueueSummary.assignedToMe} · Pending:{" "}
                {departmentQueueSummary.pending} · Critical:{" "}
                <span className="font-semibold text-destructive">
                  {departmentQueueSummary.critical}
                </span>
              </p>
            </div>
          )}

          {issues.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              No tickets raised yet.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {issues.map((issue) => (
                <li key={issue.id}>
                  <Link
                    href={`/employee/issues/${issue.ticketKey ?? issue.id}`}
                    className="block rounded-xl border border-border bg-background p-3 text-xs hover:border-accent/60 hover:bg-white"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-foreground">
                        <span className="mr-1.5 font-mono text-accent">
                          {issue.ticketKey}
                        </span>
                        {issue.title}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          issue.priority === "CRITICAL"
                            ? "bg-destructive text-white"
                            : "bg-secondary text-foreground"
                        }`}
                      >
                        {issue.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {issue.departmentName ?? "Unrouted"} ·{" "}
                      {issue.status.replaceAll("_", " ")}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <Activity className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
          <h3 className="text-base font-bold text-foreground">Recent Activity</h3>
        </div>

        {recentActivities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
            Activity on your assigned tasks and projects will appear here.
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {recentActivities.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
              >
                <p className="text-foreground/85">
                  <span className="font-semibold text-foreground">
                    {item.actorName}
                  </span>{" "}
                  {item.action}
                </p>
                <span className="shrink-0 text-[11px] text-muted-foreground/80">
                  {formatDateTime(item.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function EmployeeDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl bg-secondary"
              />
            ))}
          </div>
        </div>
      }
    >
      <EmployeeDashboardContent />
    </Suspense>
  );
}
