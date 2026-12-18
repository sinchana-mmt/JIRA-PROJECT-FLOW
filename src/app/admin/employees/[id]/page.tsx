import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import {
  ArrowLeft,
  Pencil,
  BadgeCheck,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Calendar,
  Shield,
  FolderKanban,
  ListChecks,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  Activity,
  Info,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employees";
import { UserAvatar } from "@/components/UserAvatar";
import { EmployeeStatusAction } from "@/components/admin/employees/EmployeeStatusAction";

export const metadata: Metadata = {
  title: "Employee Details — Admin | ProjectFlow",
  description: "View employee profile, assigned work, and activity.",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

async function EmployeeDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;

  const detail = await getEmployeeById(id);
  if (!detail) {
    notFound();
  }

  const { employee, workload, assignedProjects, assignedTasks, recentActivities } =
    detail;

  return (
    <div className="space-y-6">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/employees"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Employees
        </Link>

        <Link
          href={`/admin/employees/${employee.id}/edit`}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit Employee
        </Link>
      </div>

      {/* Employee Profile Header Card */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <UserAvatar
              name={employee.name}
              email={employee.email}
              image={employee.image}
              size="lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-foreground">
                  {employee.name ?? "Unnamed Employee"}
                </h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    employee.isActive
                      ? "border-success/35 bg-success/12 text-success"
                      : "border-destructive/35 bg-destructive/12 text-destructive"
                  }`}
                >
                  {employee.isActive ? "Active" : "Inactive"}
                </span>
                {employee.pendingInvite && (
                  <span className="rounded-full border border-accent/45 bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
                    Pending Invite Setup
                  </span>
                )}
                {employee.mustChangePassword && (
                  <span className="rounded-full border border-warning/45 bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-foreground">
                    Temporary Password Issued
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
                {employee.employeeId && (
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-foreground">
                    <BadgeCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    {employee.employeeId}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                  {employee.email}
                </span>
                {employee.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                    {employee.phone}
                  </span>
                )}
                {employee.department && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                    {employee.department}
                  </span>
                )}
                {employee.designation && (
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                    {employee.designation}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Role: EMPLOYEE
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-muted-foreground/80" aria-hidden="true" />
                  Joined {formatDate(employee.joiningDate ?? employee.createdAt)}
                </span>
              </div>
            </div>
          </div>

          <EmployeeStatusAction
            employeeId={employee.id}
            employeeCode={employee.employeeId}
            employeeName={employee.name ?? "Employee"}
            employeeEmail={employee.email}
            isActive={employee.isActive}
            hasPassword={employee.hasPassword}
          />
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-border bg-background p-3.5 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <p>
            Deactivating or deleting an employee with historical work safely
            blocks sign-in and releases active assignments while preserving
            completed tasks, comments, attachments, and activity logs.
          </p>
        </div>
      </section>

      {/* Workload Summary Cards */}
      <section aria-label="Employee Workload Summary">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Assigned Projects</span>
              <FolderKanban className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {workload.assignedProjects}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Assigned Tasks</span>
              <ListChecks className="h-4 w-4 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {workload.assignedTasks}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Completed</span>
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-success">
              {workload.completedTasks}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Pending</span>
              <Clock3 className="h-4 w-4 text-warning" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-foreground">
              {workload.pendingTasks}
            </p>
          </div>

          <div className="col-span-2 rounded-2xl border border-border bg-white p-4 shadow-xs lg:col-span-1">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Overdue</span>
              <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-destructive">
              {workload.overdueTasks}
            </p>
          </div>
        </div>
      </section>

      {/* Assigned Projects & Tasks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <h3 className="text-base font-bold text-foreground">
            Assigned Projects
          </h3>
          {assignedProjects.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center">
              <FolderKanban className="h-6 w-6 text-accent" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-semibold text-foreground">
                No assigned projects yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Project assignments will appear here once this employee is added
                to a project.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {assignedProjects.map((proj) => (
                <li
                  key={proj.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/admin/projects/${proj.id}`}
                      className="block truncate text-sm font-semibold text-foreground hover:text-accent"
                    >
                      {proj.name}
                    </Link>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      Status: {proj.status}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-accent">
                    {proj.progress}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <h3 className="text-base font-bold text-foreground">
            Assigned Tasks
          </h3>
          {assignedTasks.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center">
              <ListChecks className="h-6 w-6 text-accent" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-semibold text-foreground">
                No assigned tasks yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Assigned, pending, completed, and overdue tasks will display here
                once tasks are assigned to this employee.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {assignedTasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-accent">
                        {t.issueKey}
                      </span>
                      <Link
                        href={`/admin/tasks/${t.id}`}
                        className="truncate font-semibold text-foreground hover:text-accent"
                      >
                        {t.title}
                      </Link>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {t.projectName} • {t.priority}
                      {t.dueDate ? ` • Due ${t.dueDate}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-border bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/85">
                    {t.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <h3 className="text-base font-bold text-foreground">Recent Activity</h3>
        {recentActivities.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center">
            <Activity className="h-6 w-6 text-accent" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-semibold text-foreground">
              No activity history yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Employee task status updates, comments, and submissions will
              appear here once the Activity model is added.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default function EmployeeDetailsPage({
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
      <EmployeeDetailContent paramsPromise={params} />
    </Suspense>
  );
}
