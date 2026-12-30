import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  Mail,
  Phone,
  Briefcase,
  Globe,
  MapPin,
  Calendar,
  FolderKanban,
  FileText,
  User,
  GitBranch,
  CheckSquare,
  AlertOctagon,
  History,
  CheckCircle2,
  Bug,
  Ticket,
} from "lucide-react";
import type { CustomerDetailResult } from "@/lib/customers";
import {
  CreateProjectForCustomerLink,
  CustomerArchiveButton,
  CustomerStatusBadge,
} from "@/components/admin/customers/CustomerArchiveButton";
import { CustomerBranchesPanel } from "@/components/admin/customers/CustomerBranchesPanel";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";
import {
  IssuePriorityBadge,
  IssueStatusBadge,
} from "@/components/issues/IssueBadges";
import {
  CustomerShareLinksPanel,
  type CustomerShareLinkRow,
} from "@/components/issueflow/CustomerShareLinksPanel";
import { UserAvatar } from "@/components/UserAvatar";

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

interface CustomerDashboardViewProps {
  detail: CustomerDetailResult;
  mode: "admin" | "employee";
  issueFlowMeta?: {
    issueKey: string | null;
    canEditIssueKey: boolean;
    customerIssuesCount: number;
    shareLinks: CustomerShareLinkRow[];
  };
}

/**
 * Shared Customer Dashboard displaying company profile, KPIs, Branches,
 * Projects, Tasks & Statuses, Issues/Bugs/Tickets, and Customer Activity.
 */
export function CustomerDashboardView({
  detail,
  mode,
  issueFlowMeta,
}: CustomerDashboardViewProps) {
  const isAdmin = mode === "admin";
  const prefix = isAdmin ? "/admin" : "/employee";
  const { customer, stats, branches, projects, tasks, issues, activities } =
    detail;

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`${prefix}/customers`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Customers
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin ? (
            <>
              <CustomerArchiveButton
                customerId={customer.id}
                customerName={customer.name}
                status={customer.status}
              />
              <Link
                href={`/admin/customers/${customer.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
              >
                <Pencil className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Edit Customer
              </Link>
              <CreateProjectForCustomerLink customerId={customer.id} />
            </>
          ) : (
            <Link
              href={`/employee/issues/new?customerId=${encodeURIComponent(customer.id)}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
            >
              <AlertOctagon className="h-3.5 w-3.5" aria-hidden="true" />
              Raise Issue / Ticket
            </Link>
          )}
        </div>
      </div>

      {/* Customer KPI Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Branches
            </span>
            <GitBranch className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-foreground">
            {stats.totalBranches}
          </p>
          <p className="text-[11px] text-success">
            {stats.activeBranches} active
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Total Projects
            </span>
            <FolderKanban className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-foreground">
            {stats.totalProjects}
          </p>
          <p className="text-[11px] text-muted-foreground">Linked projects</p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Active Projects
            </span>
            <FolderKanban className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-accent">
            {stats.activeProjects}
          </p>
          <p className="text-[11px] text-muted-foreground">Running now</p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Completed Projects
            </span>
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-success">
            {stats.completedProjects}
          </p>
          <p className="text-[11px] text-muted-foreground">Delivered</p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Tasks
            </span>
            <CheckSquare className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-foreground">
            {stats.totalTasks}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {stats.doneTasks} done · {stats.inProgressTasks} active
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Issues / Bugs
            </span>
            <AlertOctagon className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-foreground">
            {stats.totalIssues}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {stats.openTickets} tickets · {stats.openBugs} bugs open
          </p>
        </div>
      </div>

      {/* Main Split: Left = Company Profile + Projects + Tasks + Issues + Activity, Right = Branches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          {/* Customer Company Details */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-border pb-4">
              <span className="rounded-md border border-accent/45 bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
                {customer.customerCode}
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                {customer.name}
              </h2>
              <CustomerStatusBadge status={customer.status} />
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-border bg-background p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Contact Person
                </span>
                <p className="mt-1.5 text-sm font-semibold text-foreground">
                  {customer.contactPerson ?? "Not specified"}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Email
                </span>
                <p className="mt-1.5 text-sm font-semibold text-foreground break-all">
                  {customer.email}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Phone
                </span>
                <p className="mt-1.5 text-sm font-semibold text-foreground">
                  {customer.phone ?? "Not provided"}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Briefcase
                    className="h-3.5 w-3.5 text-accent"
                    aria-hidden="true"
                  />
                  Industry
                </span>
                <p className="mt-1.5 text-sm font-semibold text-foreground">
                  {customer.industry ?? "Not specified"}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Globe className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Website
                </span>
                {customer.website ? (
                  <a
                    href={customer.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 block truncate text-sm font-semibold text-accent hover:underline"
                  >
                    {customer.website}
                  </a>
                ) : (
                  <p className="mt-1.5 text-sm font-semibold text-muted-foreground">
                    Not provided
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-border bg-background p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Calendar
                    className="h-3.5 w-3.5 text-accent"
                    aria-hidden="true"
                  />
                  Registered Date
                </span>
                <p className="mt-1.5 text-sm font-semibold text-foreground">
                  {formatDate(customer.createdAt)}
                </p>
              </div>
            </div>

            {(customer.address || (isAdmin && customer.notes)) && (
              <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                {customer.address && (
                  <div className="rounded-xl border border-border bg-background p-3.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <MapPin
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                      Company Address
                    </span>
                    <p className="mt-1.5 whitespace-pre-wrap text-foreground/90">
                      {customer.address}
                    </p>
                  </div>
                )}

                {isAdmin && customer.notes && (
                  <div className="rounded-xl border border-border bg-background p-3.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <FileText
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                      Additional Notes
                    </span>
                    <p className="mt-1.5 whitespace-pre-wrap text-foreground/90">
                      {customer.notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Associated Projects */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FolderKanban
                  className="h-4.5 w-4.5 text-accent"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-foreground">
                  Projects ({projects.length})
                </h3>
              </div>
              {isAdmin && <CreateProjectForCustomerLink customerId={customer.id} />}
            </div>

            {projects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center">
                <p className="text-sm font-semibold text-foreground">
                  No projects linked to {customer.name} yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isAdmin
                    ? "Create a project linked to this customer or one of its branches."
                    : "Projects assigned to you under this customer will appear here."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="py-3 pr-3">Project</th>
                      <th className="px-3 py-3">Branch</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Tasks</th>
                      <th className="px-3 py-3">Members</th>
                      <th className="py-3 pl-3">Due Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {projects.map((p) => (
                      <tr key={p.id} className="hover:bg-background/60">
                        <td className="py-3 pr-3 font-semibold text-foreground">
                          <Link
                            href={`${prefix}/projects/${p.id}`}
                            className="hover:text-accent"
                          >
                            {p.name}
                          </Link>
                        </td>
                        <td className="px-3 py-3">
                          {p.branch ? (
                            <Link
                              href={`${prefix}/customers/${customer.id}/branches/${p.branch.id}`}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground hover:border-accent"
                            >
                              <span className="font-mono text-[10px]">
                                {p.branch.branchCode}
                              </span>
                              <span>{p.branch.name}</span>
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">
                              Company-wide
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <ProjectStatusBadge status={p.status} />
                        </td>
                        <td className="px-3 py-3 font-mono text-foreground">
                          {p.completedTaskCount}/{p.taskCount}
                        </td>
                        <td className="px-3 py-3">
                          {p.members.length === 0 ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <div className="flex -space-x-1.5">
                              {p.members.slice(0, 4).map((m) => (
                                <UserAvatar
                                  key={m.id}
                                  name={m.name}
                                  email={m.email}
                                  image={m.image}
                                  size="sm"
                                />
                              ))}
                              {p.members.length > 4 && (
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-[10px] font-semibold">
                                  +{p.members.length - 4}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pl-3 text-muted-foreground">
                          {formatDate(p.deadline)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Tasks & Statuses */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckSquare
                  className="h-4.5 w-4.5 text-accent"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-foreground">
                  Tasks &amp; Statuses ({stats.totalTasks})
                </h3>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-foreground">
                  To Do: {stats.todoTasks}
                </span>
                <span className="rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 text-foreground">
                  In Progress: {stats.inProgressTasks}
                </span>
                <span className="rounded-full border border-warning/40 bg-warning/15 px-2.5 py-0.5 text-foreground">
                  In Review: {stats.inReviewTasks}
                </span>
                <span className="rounded-full border border-success/40 bg-success/15 px-2.5 py-0.5 text-success">
                  Done: {stats.doneTasks}
                </span>
              </div>
            </div>

            {tasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
                No tasks found under this customer&apos;s projects.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="py-2.5 pr-3">Task</th>
                      <th className="px-3 py-2.5">Project &amp; Branch</th>
                      <th className="px-3 py-2.5">Priority</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="py-2.5 pl-3">Assignee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {tasks.slice(0, 15).map((t) => (
                      <tr key={t.id} className="hover:bg-background/60">
                        <td className="py-2.5 pr-3">
                          <Link
                            href={`${prefix}/tasks/${t.id}`}
                            className="font-semibold text-foreground hover:text-accent"
                          >
                            <span className="mr-1.5 font-mono text-[10px] text-muted-foreground">
                              {t.issueKey}
                            </span>
                            {t.title}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          <Link
                            href={`${prefix}/projects/${t.projectId}`}
                            className="hover:text-foreground"
                          >
                            {t.projectName}
                          </Link>
                          {t.branchName && (
                            <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[10px] text-foreground">
                              {t.branchName}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <TaskPriorityBadge priority={t.priority} />
                        </td>
                        <td className="px-3 py-2.5">
                          <TaskStatusBadge status={t.status} />
                        </td>
                        <td className="py-2.5 pl-3 text-muted-foreground">
                          {t.assigneeName ?? "Unassigned"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Issues, Bugs & Tickets */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertOctagon
                  className="h-4.5 w-4.5 text-accent"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-foreground">
                  Issues, Bugs &amp; Tickets ({issues.length})
                </h3>
              </div>
              <Link
                href={`${prefix}/issues/new?customerId=${encodeURIComponent(customer.id)}`}
                className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-background"
              >
                + Raise Ticket / Bug
              </Link>
            </div>

            {issues.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
                No issues, bugs, or tickets recorded for {customer.name}.
              </p>
            ) : (
              <div className="space-y-2">
                {issues.slice(0, 12).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded border border-border bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                          {item.kind === "BUG" ? (
                            <Bug className="h-3 w-3 text-destructive" aria-hidden="true" />
                          ) : (
                            <Ticket className="h-3 w-3 text-accent" aria-hidden="true" />
                          )}
                          {item.ticketKey ?? item.kind}
                        </span>
                        <Link
                          href={`${prefix}/issues/${item.ticketKey ?? item.id}`}
                          className="truncate font-semibold text-foreground hover:text-accent"
                        >
                          {item.title}
                        </Link>
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Raised by {item.reportedByName}
                        {item.branchName ? ` · Branch: ${item.branchName}` : ""}
                        {item.projectName ? ` · Project: ${item.projectName}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <IssuePriorityBadge priority={item.priority} />
                      <IssueStatusBadge status={item.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Customer Activity & History */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center gap-2">
              <History className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
              <h3 className="text-base font-bold text-foreground">
                Customer Activity &amp; History ({activities.length})
              </h3>
            </div>

            {activities.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
                No activity recorded for this customer yet.
              </p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {activities.slice(0, 15).map((act) => (
                  <li
                    key={act.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <p className="text-foreground/90">
                      <span className="font-semibold text-foreground">
                        {act.actorName}
                      </span>{" "}
                      {act.action}
                    </p>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDateTime(act.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Branches */}
        <div className="space-y-6 lg:col-span-5">
          <CustomerBranchesPanel
            customerId={customer.id}
            customerName={customer.name}
            branches={branches}
            readOnly={!isAdmin}
            routePrefix={prefix}
          />

          <div className="rounded-2xl border border-border bg-white p-5 shadow-xs flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">IssueFlow</h3>
              <p className="text-xs text-muted-foreground">
                {issueFlowMeta
                  ? `${issueFlowMeta.customerIssuesCount} customer issues tracked`
                  : "Track customer-facing issues & share portals"}
              </p>
            </div>
            <Link
              href={`${prefix}/issueflow?customerId=${customer.id}`}
              className="rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              Open IssueFlow
            </Link>
          </div>
        </div>
      </div>

      {isAdmin && issueFlowMeta && (
        <CustomerShareLinksPanel
          customerId={customer.id}
          issueKey={issueFlowMeta.issueKey}
          canEditIssueKey={issueFlowMeta.canEditIssueKey}
          shareLinks={issueFlowMeta.shareLinks}
        />
      )}
    </div>
  );
}
