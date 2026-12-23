import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  GitBranch,
  MapPin,
  User,
  Mail,
  Phone,
  BookOpen,
  FolderKanban,
  CheckSquare,
  AlertOctagon,
  History,
  Bug,
  Ticket,
  Plus,
} from "lucide-react";
import type { BranchDetailResult } from "@/lib/customers";
import { CustomerStatusBadge } from "@/components/admin/customers/CustomerArchiveButton";
import { BranchControlsPanel } from "@/components/admin/customers/BranchControlsPanel";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";
import {
  IssuePriorityBadge,
  IssueStatusBadge,
} from "@/components/issues/IssueBadges";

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
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

interface BranchDashboardViewProps {
  detail: BranchDetailResult;
  mode: "admin" | "employee";
}

/**
 * Shared Branch Details view for `/admin/customers/[id]/branches/[branchId]`
 * and `/employee/customers/[id]/branches/[branchId]`.
 */
export function BranchDashboardView({
  detail,
  mode,
}: BranchDashboardViewProps) {
  const isAdmin = mode === "admin";
  const prefix = isAdmin ? "/admin" : "/employee";
  const {
    branch,
    customer,
    parentBranch,
    subBranches,
    stats,
    projects,
    tasks,
    issues,
    activities,
  } = detail;

  const locationSummary = [branch.city, branch.state, branch.country]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`${prefix}/customers/${customer.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to {customer.name}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Link
              href={`/admin/projects/new?customerId=${encodeURIComponent(
                customer.id
              )}&branchId=${encodeURIComponent(branch.id)}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Project in Branch
            </Link>
          )}
          <Link
            href={`${prefix}/issues/new?customerId=${encodeURIComponent(
              customer.id
            )}&branchId=${encodeURIComponent(branch.id)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-background"
          >
            <AlertOctagon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Raise Ticket / Bug
          </Link>
        </div>
      </div>

      {/* Admin Edit / Archive Controls */}
      {isAdmin && <BranchControlsPanel branch={branch} />}

      {/* Branch Profile & Parent Customer */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md border border-accent/45 bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
              {branch.branchCode}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {branch.name}
            </h2>
            <CustomerStatusBadge status={branch.status} />
          </div>

          <Link
            href={`${prefix}/customers/${customer.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent"
          >
            <Building2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>
              {customer.customerCode} · {customer.name}
            </span>
          </Link>
        </div>

        {parentBranch && (
          <p className="mt-3 text-xs text-muted-foreground">
            Parent Branch:{" "}
            <Link
              href={`${prefix}/customers/${customer.id}/branches/${parentBranch.id}`}
              className="font-semibold text-foreground hover:text-accent"
            >
              {parentBranch.branchCode} · {parentBranch.name}
            </Link>
          </p>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Location
            </span>
            <p className="mt-1.5 font-semibold text-foreground">
              {locationSummary || "Location not specified"}
            </p>
            {branch.address && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                {branch.address}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Branch Contact Person
            </span>
            <p className="mt-1.5 font-semibold text-foreground">
              {branch.contactPerson ?? "Not specified"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Mail className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Branch Email
            </span>
            <p className="mt-1.5 font-semibold text-foreground break-all">
              {branch.email ?? customer.email}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Phone className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Branch Phone
            </span>
            <p className="mt-1.5 font-semibold text-foreground">
              {branch.phone ?? customer.phone ?? "Not provided"}
            </p>
          </div>
        </div>

        {branch.story && (
          <div className="mt-4 rounded-xl border border-border bg-background p-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <BookOpen className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Branch Story &amp; Scope
            </span>
            <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-foreground/90">
              {branch.story}
            </p>
          </div>
        )}
      </section>

      {/* Branch KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Branch Projects
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-foreground">
            {stats.totalProjects}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {stats.activeProjects} active · {stats.completedProjects} done
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Branch Tasks
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-foreground">
            {stats.totalTasks}
          </p>
          <p className="text-[11px] text-success">{stats.doneTasks} completed</p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Open Tickets
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-accent">
            {stats.openTickets}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Open Bugs
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-destructive">
            {stats.openBugs}
          </p>
        </div>
      </div>

      {/* Sub-Branches */}
      {subBranches.length > 0 && (
        <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <GitBranch className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h3 className="text-base font-bold text-foreground">
              Sub-Branches ({subBranches.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subBranches.map((sub) => (
              <Link
                key={sub.id}
                href={`${prefix}/customers/${customer.id}/branches/${sub.id}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-3.5 text-xs hover:border-accent"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[10px] font-bold text-muted-foreground">
                    {sub.branchCode}
                  </span>
                  <p className="truncate font-bold text-foreground">{sub.name}</p>
                  {(sub.city || sub.state) && (
                    <p className="text-[11px] text-muted-foreground">
                      {[sub.city, sub.state].filter(Boolean).join(", ")}
                    </p>
                  )}
                </div>
                <CustomerStatusBadge status={sub.status} />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Projects & Tasks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <FolderKanban className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h3 className="text-base font-bold text-foreground">
              Projects in Branch ({projects.length})
            </h3>
          </div>

          {projects.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              No projects linked to this branch yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      href={`${prefix}/projects/${p.id}`}
                      className="block truncate font-bold text-foreground hover:text-accent"
                    >
                      {p.name}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {p.completedTaskCount}/{p.taskCount} tasks · Due{" "}
                      {formatDate(p.deadline)}
                    </p>
                  </div>
                  <ProjectStatusBadge status={p.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <CheckSquare className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h3 className="text-base font-bold text-foreground">
              Tasks ({tasks.length})
            </h3>
          </div>

          {tasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              No tasks under this branch yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {tasks.slice(0, 12).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      href={`${prefix}/tasks/${t.id}`}
                      className="block truncate font-semibold text-foreground hover:text-accent"
                    >
                      <span className="mr-1.5 font-mono text-[10px] text-muted-foreground">
                        {t.issueKey}
                      </span>
                      {t.title}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {t.projectName} · {t.assigneeName ?? "Unassigned"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <TaskPriorityBadge priority={t.priority} />
                    <TaskStatusBadge status={t.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Issues / Bugs / Tickets + Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <AlertOctagon className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h3 className="text-base font-bold text-foreground">
              Issues, Bugs &amp; Tickets ({issues.length})
            </h3>
          </div>

          {issues.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              No issues, bugs, or tickets associated with this branch.
            </p>
          ) : (
            <div className="space-y-2">
              {issues.map((i) => (
                <div
                  key={i.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {i.kind === "BUG" ? (
                        <Bug className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                      ) : (
                        <Ticket className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      )}
                      <Link
                        href={`${prefix}/issues/${i.ticketKey ?? i.id}`}
                        className="truncate font-semibold text-foreground hover:text-accent"
                      >
                        <span className="mr-1 font-mono text-[10px] text-muted-foreground">
                          {i.ticketKey ?? i.kind}
                        </span>
                        {i.title}
                      </Link>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {i.reportedByName}
                      {i.projectName ? ` · ${i.projectName}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <IssuePriorityBadge priority={i.priority} />
                    <IssueStatusBadge status={i.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <h3 className="text-base font-bold text-foreground">
              Branch Activity ({activities.length})
            </h3>
          </div>

          {activities.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              No branch activity logged yet.
            </p>
          ) : (
            <ul className="divide-y divide-border text-xs">
              {activities.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <p className="text-foreground/90">
                    <span className="font-semibold text-foreground">
                      {a.actorName}
                    </span>{" "}
                    {a.action}
                  </p>
                  <span className="text-[11px] text-muted-foreground">
                    {formatDateTime(a.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
