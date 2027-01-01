import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import Link from "next/link";
import { AlertOctagon, ArrowRight, Globe } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getAdminDashboardData } from "@/lib/admin-dashboard";
import { DashboardStats } from "@/components/admin/DashboardStats";
import { AdminDashboardProjects } from "@/components/admin/AdminDashboardProjects";
import { ProjectProgressChart } from "@/components/admin/ProjectProgressChart";
import { IssueFlowStatusChart } from "@/components/issueflow/IssueFlowStatusChart";

export const metadata: Metadata = {
  title: "Admin Dashboard — ProjectFlow",
  description:
    "ProjectFlow Administrator overview with live workspace metrics, project progress, tickets, and IssueFlow analytics.",
};

async function AdminDashboardContent() {
  await requireRole(Role.ADMIN);
  const data = await getAdminDashboardData();

  return (
    <div className="flex flex-col gap-4">
      <DashboardStats
        metrics={data.metrics}
        deadlines={data.upcomingDeadlines}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:h-[calc(100vh-12.5rem)] lg:min-h-[520px]">
        <div className="flex min-h-0 flex-col lg:col-span-5">
          <AdminDashboardProjects projects={data.dashboardProjects} />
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
                href="/admin/issues"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground/85 hover:bg-background"
              >
                View
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              <Link
                href="/admin/issues"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Total
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {data.ticketStats.total}
                </p>
              </Link>
              <Link
                href="/admin/issues?status=OPEN"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Open
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {data.ticketStats.open}
                </p>
              </Link>
              <Link
                href="/admin/issues?status=IN_PROGRESS"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Prog
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {data.ticketStats.inProgress}
                </p>
              </Link>
              <Link
                href="/admin/issues?priority=CRITICAL"
                className="rounded-xl border border-destructive/35 bg-destructive/10 p-2 text-center transition-colors hover:border-destructive/70"
              >
                <p className="text-[10px] font-semibold uppercase text-destructive">
                  Crit
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-destructive">
                  {data.ticketStats.critical}
                </p>
              </Link>
              <Link
                href="/admin/issues?status=RESOLVED"
                className="rounded-xl border border-success/35 bg-success/10 p-2 text-center transition-colors hover:border-success/70"
              >
                <p className="text-[10px] font-semibold uppercase text-success">
                  Done
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-success">
                  {data.ticketStats.resolved}
                </p>
              </Link>
            </div>

            {data.ticketStats.byDepartment.length > 0 && (
              <div className="mt-3 min-h-0 flex-1 overflow-y-auto border-t border-border pt-2">
                <table className="w-full text-left text-[11px]">
                  <thead className="text-[10px] font-semibold uppercase text-muted-foreground">
                    <tr>
                      <th className="py-1 pr-2">Department</th>
                      <th className="px-1.5 py-1 text-right">Tot</th>
                      <th className="px-1.5 py-1 text-right">Open</th>
                      <th className="py-1 pl-1.5 text-right">Done</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.ticketStats.byDepartment.map((dept) => (
                      <tr key={dept.departmentId ?? dept.departmentName}>
                        <td className="py-1.5 pr-2 font-semibold text-foreground">
                          {dept.departmentId ? (
                            <Link
                              href={`/admin/issues?departmentId=${dept.departmentId}`}
                              className="hover:text-accent hover:underline"
                            >
                              {dept.departmentName}
                            </Link>
                          ) : (
                            dept.departmentName
                          )}
                        </td>
                        <td className="px-1.5 py-1.5 text-right font-mono font-semibold">
                          {dept.total}
                        </td>
                        <td className="px-1.5 py-1.5 text-right font-mono">
                          {dept.open}
                        </td>
                        <td className="py-1.5 pl-1.5 text-right font-mono text-success">
                          {dept.resolved}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
                href="/admin/issueflow"
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground/85 hover:bg-background"
              >
                Open
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              <Link
                href="/admin/issueflow"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Total
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {data.issueFlowStats.total}
                </p>
              </Link>
              <Link
                href="/admin/issueflow?status=OPEN"
                className="rounded-xl border border-warning/35 bg-warning/10 p-2 text-center transition-colors hover:border-warning/70"
              >
                <p className="text-[10px] font-semibold uppercase text-warning">
                  Open
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-warning">
                  {data.issueFlowStats.open}
                </p>
              </Link>
              <Link
                href="/admin/issueflow?status=PENDING"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Pend
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-foreground">
                  {data.issueFlowStats.pending}
                </p>
              </Link>
              <Link
                href="/admin/issueflow?status=IN_PROGRESS"
                className="rounded-xl border border-border bg-background p-2 text-center transition-colors hover:border-accent/60 hover:bg-secondary/40"
              >
                <p className="text-[10px] font-semibold uppercase text-muted-foreground">
                  Prog
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-primary">
                  {data.issueFlowStats.inProgress}
                </p>
              </Link>
              <Link
                href="/admin/issueflow?status=CLOSED"
                className="rounded-xl border border-success/35 bg-success/10 p-2 text-center transition-colors hover:border-success/70"
              >
                <p className="text-[10px] font-semibold uppercase text-success">
                  Done
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-success">
                  {data.issueFlowStats.closed}
                </p>
              </Link>
            </div>
          </section>
        </div>

        <div className="flex min-h-0 flex-col gap-4 lg:col-span-4">
          <ProjectProgressChart
            data={data.projectProgress}
            basePath="/admin/projects"
            compact
          />
          <IssueFlowStatusChart
            stats={data.issueFlowStats}
            basePath="/admin/issueflow"
            compact
          />
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-2xl bg-secondary"
              />
            ))}
          </div>
          <div className="h-[540px] animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
