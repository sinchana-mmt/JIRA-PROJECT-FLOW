"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Paperclip,
  RotateCcw,
  Search,
  UserX,
} from "lucide-react";
import { FollowUpStatus } from "@prisma/client";
import { FollowUpStatusBadge } from "@/components/daily-followup/FollowUpStatusBadge";
import { FollowUpPolicyToggle } from "@/components/admin/FollowUpPolicyToggle";
import type { AdminFollowUpDashboardData } from "@/lib/daily-followup";
import { formatMinutesToDuration } from "@/lib/validations/daily-followup";

export function AdminDailyFollowUpsClient({
  data,
  initialFilters,
}: {
  data: AdminFollowUpDashboardData;
  initialFilters: {
    q: string;
    employeeId: string;
    projectId: string;
    status: string;
    date: string;
    blockersOnly: boolean;
  };
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialFilters.q);
  const [employeeId, setEmployeeId] = useState(initialFilters.employeeId);
  const [projectId, setProjectId] = useState(initialFilters.projectId);
  const [status, setStatus] = useState(initialFilters.status);
  const [date, setDate] = useState(initialFilters.date);
  const [blockersOnly, setBlockersOnly] = useState(initialFilters.blockersOnly);

  function applyFilters(
    overrides: Partial<{
      q: string;
      employeeId: string;
      projectId: string;
      status: string;
      date: string;
      blockersOnly: boolean;
      page: number;
    }> = {},
  ) {
    const next = {
      q: overrides.q ?? q,
      employeeId: overrides.employeeId ?? employeeId,
      projectId: overrides.projectId ?? projectId,
      status: overrides.status ?? status,
      date: overrides.date ?? date,
      blockersOnly: overrides.blockersOnly ?? blockersOnly,
      page: overrides.page ?? 1,
    };

    const qs = new URLSearchParams();
    if (next.q.trim()) qs.set("q", next.q.trim());
    if (next.employeeId) qs.set("employeeId", next.employeeId);
    if (next.projectId) qs.set("projectId", next.projectId);
    if (next.status) qs.set("status", next.status);
    if (next.date) qs.set("date", next.date);
    if (next.blockersOnly) qs.set("blockers", "1");
    if (next.page > 1) qs.set("page", String(next.page));

    const queryString = qs.toString();
    router.push(
      queryString
        ? `/admin/daily-followups?${queryString}`
        : "/admin/daily-followups",
    );
  }

  function handleReset() {
    setQ("");
    setEmployeeId("");
    setProjectId("");
    setStatus("");
    setDate("");
    setBlockersOnly(false);
    router.push("/admin/daily-followups");
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Submitted Today ({data.todayIso})
            </p>
            <p className="mt-1.5 text-2xl font-bold text-foreground">
              {data.summary.submittedToday}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Entries With Blockers
            </p>
            <p className="mt-1.5 text-2xl font-bold text-destructive">
              {data.summary.withBlockers}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/12 text-destructive">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Follow-up Requested
            </p>
            <p className="mt-1.5 text-2xl font-bold text-foreground">
              {data.summary.needsFollowUp}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-warning">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Admin Backdate Policy Control + Missing Today Accountability */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <FollowUpPolicyToggle
            initialAllowBackdated={data.allowBackdatedFollowups}
          />
        </div>

        <div className="rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserX className="h-4.5 w-4.5 text-muted-foreground" aria-hidden="true" />
              <h3 className="text-sm font-bold text-foreground">
                Pending Today ({data.summary.missingTodayEmployees.length})
              </h3>
            </div>
            <span className="text-[11px] text-muted-foreground">{data.todayIso}</span>
          </div>
          {data.summary.missingTodayEmployees.length === 0 ? (
            <p className="mt-3 text-xs font-medium text-success">
              All active employees have documented their work for today.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {data.summary.missingTodayEmployees.slice(0, 12).map((emp) => (
                <Link
                  key={emp.id}
                  href={`/admin/employees/${emp.id}`}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground/85 hover:border-accent/60 hover:text-foreground"
                >
                  {emp.name ?? emp.email}
                </Link>
              ))}
              {data.summary.missingTodayEmployees.length > 12 && (
                <span className="px-2 py-1 text-xs text-muted-foreground">
                  +{data.summary.missingTodayEmployees.length - 12} more
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Filter Bar */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyFilters({ page: 1 });
          }}
          className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6"
        >
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search work, blockers, issues, employee..."
              className="w-full rounded-xl border border-border bg-white py-2 pr-3 pl-9 text-xs text-foreground focus:border-accent focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by employee"
            value={employeeId}
            onChange={(e) => {
              setEmployeeId(e.target.value);
              applyFilters({ employeeId: e.target.value, page: 1 });
            }}
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">All Employees</option>
            {data.filterOptions.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by project"
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              applyFilters({ projectId: e.target.value, page: 1 });
            }}
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">All Projects</option>
            {data.filterOptions.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by review status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              applyFilters({ status: e.target.value, page: 1 });
            }}
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value={FollowUpStatus.SUBMITTED}>Submitted</option>
            <option value={FollowUpStatus.FOLLOW_UP_NEEDED}>Follow-up Needed</option>
            <option value={FollowUpStatus.REVIEWED}>Reviewed</option>
            <option value={FollowUpStatus.RESOLVED}>Resolved</option>
          </select>

          <div className="relative">
            <Calendar
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              type="date"
              aria-label="Filter by entry date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                applyFilters({ date: e.target.value, page: 1 });
              }}
              className="w-full rounded-xl border border-border bg-white py-2 pr-3 pl-8.5 text-xs text-foreground focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2 lg:col-span-6">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground/85">
              <input
                type="checkbox"
                checked={blockersOnly}
                onChange={(e) => {
                  setBlockersOnly(e.target.checked);
                  applyFilters({ blockersOnly: e.target.checked, page: 1 });
                }}
                className="h-4 w-4 rounded border-border text-accent focus:ring-ring"
              />
              Show only entries reporting blockers, issues, or follow-up needed
            </label>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
              >
                Apply Search
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Documentation Table */}
      <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-base font-bold text-foreground">
            Employee Work Documentation Logs
          </h2>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground/85">
            {data.total} record{data.total === 1 ? "" : "s"}
          </span>
        </div>

        {data.entries.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <ClipboardList
              className="mx-auto h-9 w-9 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-semibold text-foreground">
              No daily follow-ups found
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Adjust your filters or wait for employees to submit daily documentation.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-xs">
              <thead className="bg-background text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Project / Task</th>
                  <th className="px-4 py-3">Work Completed &amp; Signals</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {data.entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-background">
                    <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-foreground">
                      {entry.entryDate}
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/admin/employees/${entry.employee.id}`}
                        className="font-semibold text-foreground hover:text-accent"
                      >
                        {entry.employee.name ?? entry.employee.email}
                      </Link>
                      <p className="text-[11px] text-muted-foreground">
                        {entry.employee.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/admin/projects/${entry.project.id}`}
                        className="font-semibold text-foreground hover:underline"
                      >
                        {entry.project.name}
                      </Link>
                      {entry.task && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {entry.task.issueKey} · {entry.task.title}
                        </p>
                      )}
                      {entry.reportedIssue && (
                        <p className="mt-0.5 text-[11px] font-medium text-foreground">
                          New Issue: {entry.reportedIssue}
                        </p>
                      )}
                    </td>
                    <td className="max-w-md px-4 py-3.5">
                      <p className="line-clamp-2 text-foreground/85">
                        {entry.workCompleted}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {entry.blockers && (
                          <span className="rounded bg-destructive/12 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                            Blocker
                          </span>
                        )}
                        {entry.issuesFaced && (
                          <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                            Issue
                          </span>
                        )}
                        {entry.followUpRequired && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                            Needs Follow-up
                          </span>
                        )}
                        {entry.attachments.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            <Paperclip className="h-2.5 w-2.5" aria-hidden="true" />
                            {entry.attachments.length}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-muted-foreground">
                      {formatMinutesToDuration(entry.timeSpentMinutes)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <FollowUpStatusBadge status={entry.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <Link
                        href={`/admin/daily-followups/${entry.id}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent/20"
                      >
                        Review
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
            <span>
              Page {data.page} of {data.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => applyFilters({ page: Math.max(1, data.page - 1) })}
                className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 font-medium hover:bg-background disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() =>
                  applyFilters({ page: Math.min(data.totalPages, data.page + 1) })
                }
                className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 font-medium hover:bg-background disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
