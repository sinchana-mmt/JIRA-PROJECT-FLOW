import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import Link from "next/link";
import { AlertOctagon, ArrowRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getAdminDashboardData } from "@/lib/admin-dashboard";
import { DashboardStats } from "@/components/admin/DashboardStats";
import { QuickActions } from "@/components/admin/QuickActions";
import { AdminDashboardProjects } from "@/components/admin/AdminDashboardProjects";
import { ProjectProgressChart } from "@/components/admin/ProjectProgressChart";
import { TaskStatusChart } from "@/components/admin/TaskStatusChart";
import { EmployeeWorkloadChart } from "@/components/admin/EmployeeWorkloadChart";
import { RecentActivity } from "@/components/admin/RecentActivity";
import { UpcomingDeadlines } from "@/components/admin/UpcomingDeadlines";

export const metadata: Metadata = {
  title: "Admin Dashboard — ProjectFlow",
  description:
    "ProjectFlow Administrator overview with live workspace metrics, analytics, activity, and deadlines.",
};

async function AdminDashboardContent() {
  const admin = await requireRole(Role.ADMIN);
  const data = await getAdminDashboardData();

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-secondary/65 p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Workspace Overview
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Welcome back, {admin.name ?? "Administrator"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor team capacity, project progress, task distribution, and
            upcoming deadlines from one centralized dashboard.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-accent/45 bg-white px-3.5 py-2 text-xs font-medium text-foreground/85 shadow-2xs">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
          <span>PostgreSQL Connected</span>
        </div>
      </div>

      {/* 6 Overview Metric Cards */}
      <DashboardStats metrics={data.metrics} />

      {/* Quick Action Shortcuts */}
      <QuickActions />

      {/* Project Information, Status Filter & Editable Progress */}
      <AdminDashboardProjects projects={data.dashboardProjects} />

      {/* Tickets & Department Statistics Overview */}
      <section
        aria-label="Ticket Statistics"
        className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-foreground">
                Issues &amp; Tickets Overview
              </h2>
              <p className="text-xs text-muted-foreground">
                Live ticket totals and department-wise routing across PostgreSQL
              </p>
            </div>
          </div>
          <Link
            href="/admin/issues"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            Manage Tickets
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">
              Total Tickets
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {data.ticketStats.total}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">
              Open / Waiting
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {data.ticketStats.open}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-background p-3.5">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">
              In Progress
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {data.ticketStats.inProgress}
            </p>
          </div>
          <div className="rounded-xl border border-destructive/35 bg-destructive/10 p-3.5">
            <p className="text-[11px] font-semibold uppercase text-destructive">
              Critical
            </p>
            <p className="mt-1 text-2xl font-extrabold text-destructive">
              {data.ticketStats.critical}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-success/35 bg-success/10 p-3.5 sm:col-span-1">
            <p className="text-[11px] font-semibold uppercase text-success">
              Resolved
            </p>
            <p className="mt-1 text-2xl font-extrabold text-success">
              {data.ticketStats.resolved}
            </p>
          </div>
        </div>

        {data.ticketStats.byDepartment.length > 0 && (
          <div className="overflow-x-auto border-t border-border pt-3">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Department</th>
                  <th className="px-3 py-2 text-right">Total</th>
                  <th className="px-3 py-2 text-right">Open</th>
                  <th className="px-3 py-2 text-right">In Progress</th>
                  <th className="py-2 pl-3 text-right">Resolved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.ticketStats.byDepartment.map((dept) => (
                  <tr key={dept.departmentId ?? dept.departmentName}>
                    <td className="py-2 pr-3 font-semibold text-foreground">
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
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {dept.total}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {dept.open}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {dept.inProgress}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-success">
                      {dept.resolved}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Analytics Charts (Recharts) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ProjectProgressChart data={data.projectProgress} />
        <TaskStatusChart data={data.taskStatus} />
        <EmployeeWorkloadChart
          data={data.employeeWorkload}
          totalEmployees={data.metrics.totalEmployees}
        />
      </div>

      {/* Activity Feed & Upcoming Deadlines */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5">
          <RecentActivity activities={data.recentActivities} />
        </div>
        <div className="xl:col-span-7">
          <UpcomingDeadlines deadlines={data.upcomingDeadlines} />
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl bg-secondary"
              />
            ))}
          </div>
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
