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
  ArrowRight,
  Globe,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getEmployeeDashboardData } from "@/lib/employee-portal";
import { ProjectProgressChart } from "@/components/admin/ProjectProgressChart";
import { IssueFlowStatusChart } from "@/components/issueflow/IssueFlowStatusChart";
import { EmployeeDashboardProjects } from "@/components/employee/EmployeeDashboardProjects";
import {
  UpcomingDeadlinesStatTrigger,
  type DeadlinePopupItem,
} from "@/components/shared/UpcomingDeadlinesModal";

export const metadata: Metadata = {
  title: "Employee Dashboard — ProjectFlow",
  description:
    "View your assigned projects, tasks, tickets, deadlines, and IssueFlow status.",
};

function formatShortDate(date: Date | null): string {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

async function EmployeeDashboardContent() {
  const employee = await requireRole(Role.EMPLOYEE);
  const data = await getEmployeeDashboardData(employee.id);
  const {
    stats,
    assignedProjects,
    ticketSummary,
    departmentQueueSummary,
    upcomingDeadlines,
    issueFlowStats,
  } = data;

  const statCards = [
    {
      label: "Projects",
      value: stats.assignedProjects,
      href: "/employee/projects",
      icon: FolderKanban,
      style: "bg-secondary text-accent border-border",
    },
    {
      label: "Total Tasks",
      value: stats.totalAssignedTasks,
      href: "/employee/tasks",
      icon: ListChecks,
      style: "bg-secondary text-accent border-border",
    },
    {
      label: "Completed",
      value: stats.completedTasks,
      href: "/employee/tasks?status=DONE",
      icon: CheckCircle2,
      style: "bg-success/12 text-success border-success/35",
    },
    {
      label: "Pending",
      value: stats.pendingTasks,
      href: "/employee/tasks?status=TODO",
      icon: Clock3,
      style: "bg-warning/15 text-warning border-warning/45",
    },
    {
      label: "In Progress",
      value: stats.inProgressTasks,
      href: "/employee/tasks?status=IN_PROGRESS",
      icon: Loader2,
      style: "bg-secondary text-accent border-border",
    },
    {
      label: "Overdue",
      value: stats.overdueTasks,
      href: "/employee/tasks?due=overdue",
      icon: AlertTriangle,
      style: "bg-destructive/12 text-destructive border-destructive/35",
    },
  ];

  const popupDeadlines: DeadlinePopupItem[] = upcomingDeadlines.map((d) => ({
    id: d.id,
    taskName: d.title,
    projectName: d.projectName,
    dueDate: formatShortDate(d.dueDate),
    priority: d.priority,
    status: d.status.replaceAll("_", " "),
    isOverdue: d.isOverdue,
  }));

  const dashboardProjects = assignedProjects.map((project) => ({
    id: project.id,
    name: project.name,
    status: project.status,
    deadlineLabel: formatShortDate(project.deadline),
    totalTasks: project.totalTasks,
    completedTasks: project.completedTasks,
    completionPercentage: project.completionPercentage,
  }));

  const projectProgress = assignedProjects.slice(0, 6).map((project) => ({
    id: project.id,
    name:
      project.name.length > 18
        ? `${project.name.slice(0, 16)}...`
        : project.name,
    completion: project.completionPercentage,
  }));

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Employee Task Summary">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="group flex items-center justify-between gap-2 rounded-2xl border border-border bg-white p-3.5 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/70 hover:shadow-md hover:shadow-primary/10 focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground group-hover:text-foreground">
                    {card.label}
                  </p>
                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
                    {card.value}
                  </p>
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.style}`}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
              </Link>
            );
          })}

          <UpcomingDeadlinesStatTrigger
            deadlines={popupDeadlines}
            taskBasePath="/employee/tasks"
            showAssignee={false}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:h-[calc(100vh-12.5rem)] lg:min-h-[520px]">
        <div className="flex min-h-0 flex-col lg:col-span-5">
          <EmployeeDashboardProjects projects={dashboardProjects} />
        </div>

        <div className="flex min-h-0 flex-col gap-4 lg:col-span-3">
          <section
            aria-label="Ticket Statistics"
            className="flex min-h-0 flex-1 flex-col rounded-2xl border border-border bg-white p-4 shadow-xs"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertOctagon
                  className="h-4 w-4 text-accent"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-bold text-foreground">
                  Issues &amp; Tickets
                </h2>
              </div>
              <Link
                href="/employee/issues"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground/85 hover:bg-background"
              >
                View
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              <Link
                href="/employee/issues"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Total
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {ticketSummary.submittedTotal}
                </p>
              </Link>
              <Link
                href="/employee/issues?status=OPEN"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Open
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {ticketSummary.submittedOpen}
                </p>
              </Link>
              <Link
                href="/employee/issues?status=IN_PROGRESS"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Prog
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {ticketSummary.submittedInProgress}
                </p>
              </Link>
              <Link
                href="/employee/issues?status=WAITING_FOR_EMPLOYEE"
                className="rounded-xl border border-warning/35 bg-warning/10 p-2 text-center transition-colors hover:border-warning/70"
              >
                <p className="text-[10px] font-semibold uppercase text-warning">
                  Wait
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-warning">
                  {ticketSummary.waitingForMyResponse}
                </p>
              </Link>
              <Link
                href="/employee/issues?status=RESOLVED"
                className="rounded-xl border border-success/35 bg-success/10 p-2 text-center transition-colors hover:border-success/70"
              >
                <p className="text-[10px] font-semibold uppercase text-success">
                  Done
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-success">
                  {ticketSummary.submittedResolved}
                </p>
              </Link>
            </div>

            {departmentQueueSummary && (
              <Link
                href="/employee/issues?scope=department"
                className="mt-3 block rounded-xl border border-accent/40 bg-secondary/50 p-3 text-xs transition-colors hover:border-accent"
              >
                <div className="flex items-center justify-between font-bold text-foreground">
                  <span>{departmentQueueSummary.departmentName} Queue</span>
                  <span className="text-accent">Open</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Total: {departmentQueueSummary.total} · Mine:{" "}
                  {departmentQueueSummary.assignedToMe} · Pending:{" "}
                  {departmentQueueSummary.pending} · Critical:{" "}
                  <span className="font-semibold text-destructive">
                    {departmentQueueSummary.critical}
                  </span>
                </p>
              </Link>
            )}
          </section>

          <section
            aria-label="IssueFlow Overview"
            className="flex flex-col rounded-2xl border border-border bg-white p-4 shadow-xs"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="text-sm font-bold text-foreground">IssueFlow</h2>
              </div>
              <Link
                href="/employee/issueflow"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground/85 hover:bg-background"
              >
                Open
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              <Link
                href="/employee/issueflow"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Total
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {issueFlowStats.total}
                </p>
              </Link>
              <Link
                href="/employee/issueflow?status=OPEN"
                className="rounded-xl border border-warning/35 bg-warning/10 p-2 text-center transition-colors hover:border-warning/70"
              >
                <p className="text-[10px] font-semibold uppercase text-warning">
                  Open
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-warning">
                  {issueFlowStats.open}
                </p>
              </Link>
              <Link
                href="/employee/issueflow?status=PENDING"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Pend
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {issueFlowStats.pending}
                </p>
              </Link>
              <Link
                href="/employee/issueflow?status=IN_PROGRESS"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Prog
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-primary">
                  {issueFlowStats.inProgress}
                </p>
              </Link>
              <Link
                href="/employee/issueflow?status=CLOSED"
                className="rounded-xl border border-success/35 bg-success/10 p-2 text-center transition-colors hover:border-success/70"
              >
                <p className="text-[10px] font-semibold uppercase text-success">
                  Done
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-success">
                  {issueFlowStats.closed}
                </p>
              </Link>
            </div>
          </section>
        </div>

        <div className="flex min-h-0 flex-col gap-4 lg:col-span-4">
          <ProjectProgressChart
            data={projectProgress}
            basePath="/employee/projects"
            compact
          />
          <IssueFlowStatusChart
            stats={issueFlowStats}
            basePath="/employee/issueflow"
            compact
          />
        </div>
      </div>
    </div>
  );
}

export default function EmployeeDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl bg-secondary"
              />
            ))}
          </div>
          <div className="h-[540px] animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeDashboardContent />
    </Suspense>
  );
}
