"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock3,
  Download,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  FolderKanban,
  Info,
  ListChecks,
  Loader2,
  Percent,
  RotateCcw,
  Users,
  X,
} from "lucide-react";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";
import {
  EmployeeWorkloadComparisonChart,
  ProjectComparisonChart,
  TasksByPriorityReportChart,
  TasksByStatusReportChart,
} from "@/components/reports/ReportCharts";
import type {
  AdminReportsData,
  EmployeeWorkloadReportRow,
  ReportDatePreset,
} from "@/lib/reports-types";

interface AdminReportsClientProps {
  data: AdminReportsData;
}

function buildFilterQuery(params: {
  range: ReportDatePreset;
  from: string;
  to: string;
  employeeId: string;
  projectId: string;
  customerId: string;
  branchId: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("range", params.range);
  if (params.range === "custom" && params.from && params.to) {
    qs.set("from", params.from);
    qs.set("to", params.to);
  }
  if (params.employeeId) {
    qs.set("employeeId", params.employeeId);
  }
  if (params.projectId) {
    qs.set("projectId", params.projectId);
  }
  if (params.customerId) {
    qs.set("customerId", params.customerId);
  }
  if (params.branchId) {
    qs.set("branchId", params.branchId);
  }
  return qs.toString();
}

function WorkloadLevelBadge({
  level,
}: {
  level: EmployeeWorkloadReportRow["workloadLevel"];
}) {
  const styles: Record<EmployeeWorkloadReportRow["workloadLevel"], string> = {
    Heavy: "bg-destructive/12 text-destructive ring-destructive/35",
    Balanced: "bg-secondary text-foreground ring-accent/45",
    Light: "bg-success/12 text-success ring-success/35",
    "No Open Load": "bg-secondary text-muted-foreground ring-border",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${styles[level]}`}
    >
      {level}
    </span>
  );
}

export function AdminReportsClient({ data }: AdminReportsClientProps) {
  const router = useRouter();
  const [range, setRange] = useState<ReportDatePreset>(data.range.preset);
  const [from, setFrom] = useState(data.range.from);
  const [to, setTo] = useState(data.range.to);
  const [employeeId, setEmployeeId] = useState(data.filters.employeeId ?? "");
  const [projectId, setProjectId] = useState(data.filters.projectId ?? "");
  const [customerId, setCustomerId] = useState(data.filters.customerId ?? "");
  const [branchId, setBranchId] = useState(data.filters.branchId ?? "");
  const [activeDetailModal, setActiveDetailModal] = useState<
    "projects" | "workload" | null
  >(null);

  const visibleBranches = (data.filterOptions.branches ?? []).filter(
    (b) => !customerId || b.customerId === customerId
  );

  useEffect(() => {
    if (!activeDetailModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveDetailModal(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeDetailModal]);

  function navigateWithFilters(next: {
    range?: ReportDatePreset;
    from?: string;
    to?: string;
    employeeId?: string;
    projectId?: string;
    customerId?: string;
    branchId?: string;
  }) {
    const resolvedRange = next.range ?? range;
    const resolvedFrom = next.from ?? from;
    const resolvedTo = next.to ?? to;
    const resolvedEmployee =
      next.employeeId !== undefined ? next.employeeId : employeeId;
    const resolvedProject =
      next.projectId !== undefined ? next.projectId : projectId;
    const resolvedCustomer =
      next.customerId !== undefined ? next.customerId : customerId;
    const resolvedBranch =
      next.branchId !== undefined ? next.branchId : branchId;

    const queryString = buildFilterQuery({
      range: resolvedRange,
      from: resolvedFrom,
      to: resolvedTo,
      employeeId: resolvedEmployee,
      projectId: resolvedProject,
      customerId: resolvedCustomer,
      branchId: resolvedBranch,
    });
    router.push(`/admin/reports?${queryString}`);
  }

  function handlePresetClick(nextPreset: ReportDatePreset) {
    setRange(nextPreset);
    if (nextPreset !== "custom") {
      navigateWithFilters({ range: nextPreset });
    }
  }

  function handleApplyCustom(e: React.FormEvent) {
    e.preventDefault();
    navigateWithFilters({ range: "custom", from, to });
  }

  function handleResetFilters() {
    setRange("30d");
    setEmployeeId("");
    setProjectId("");
    setCustomerId("");
    setBranchId("");
    router.push("/admin/reports");
  }

  const exportQuery = buildFilterQuery({
    range: data.range.preset,
    from: data.range.from,
    to: data.range.to,
    employeeId: data.filters.employeeId ?? "",
    projectId: data.filters.projectId ?? "",
    customerId: data.filters.customerId ?? "",
    branchId: data.filters.branchId ?? "",
  });

  const summaryCards = [
    {
      label: "Total Projects",
      value: data.summary.totalProjects,
      sub: "Matched in date window",
      icon: FolderKanban,
      tone: "bg-secondary text-accent",
    },
    {
      label: "Active Projects",
      value: data.summary.activeProjects,
      sub: "Currently in ACTIVE status",
      icon: BarChart3,
      tone: "bg-secondary text-accent",
    },
    {
      label: "Completed Projects",
      value: data.summary.completedProjects,
      sub: "Marked COMPLETED",
      icon: FolderCheck,
      tone: "bg-success/12 text-success",
    },
    {
      label: "Total Tasks",
      value: data.summary.totalTasks,
      sub: data.range.label,
      icon: ListChecks,
      tone: "bg-secondary text-foreground/85",
    },
    {
      label: "Completed Tasks",
      value: data.summary.completedTasks,
      sub: "Tasks marked DONE",
      icon: CheckCircle2,
      tone: "bg-success/12 text-success",
    },
    {
      label: "Pending Tasks",
      value: data.summary.pendingTasks,
      sub: "To Do, In Progress & In Review",
      icon: Clock3,
      tone: "bg-warning/15 text-warning",
    },
    {
      label: "In-Progress Tasks",
      value: data.summary.inProgressTasks,
      sub: "Actively worked on",
      icon: Loader2,
      tone: "bg-secondary text-accent",
    },
    {
      label: "Overdue Tasks",
      value: data.summary.overdueTasks,
      sub: "Past due & not DONE",
      icon: AlertTriangle,
      tone: "bg-destructive/12 text-destructive",
    },
    {
      label: "Task Completion Rate",
      value: `${data.summary.taskCompletionRate}%`,
      sub: "Completed / Total filtered tasks",
      icon: Percent,
      tone: "bg-secondary text-accent",
    },
  ];

  const totalProjectsTracked = data.projectPerformance.length;
  const avgProjectCompletion =
    totalProjectsTracked > 0
      ? Math.round(
          data.projectPerformance.reduce(
            (sum, p) => sum + p.completionPercentage,
            0
          ) / totalProjectsTracked
        )
      : 0;
  const projectsWithOverdue = data.projectPerformance.filter(
    (p) => p.overdueTasks > 0
  ).length;

  const totalEmployeesTracked = data.employeeWorkload.length;
  const activeAssigneesCount = data.employeeWorkload.filter(
    (e) => e.assignedTasks > 0
  ).length;
  const heavyLoadEmployeesCount = data.employeeWorkload.filter(
    (e) => e.workloadLevel === "Heavy"
  ).length;
  const totalEmployeeOverdue = data.employeeWorkload.reduce(
    (sum, e) => sum + e.overdueTasks,
    0
  );

  return (
    <div className="space-y-6">
      {/* Header + Export toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Analytics, Workload &amp; Reports
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Showing live PostgreSQL metrics for{" "}
            <span className="font-semibold text-foreground">
              {data.range.label}
            </span>{" "}
            ({data.range.from} to {data.range.to}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`/api/reports/export?format=csv&${exportQuery}`}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground"
          >
            <FileSpreadsheet
              className="h-4 w-4 text-success"
              aria-hidden="true"
            />
            Export CSV
          </a>
          <a
            href={`/api/reports/export?format=pdf&${exportQuery}`}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary/90"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Export PDF
            <Download className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Filters bar */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground/85">
              <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Date Range
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "7d", label: "Last 7 days" },
                  { id: "30d", label: "Last 30 days" },
                  { id: "90d", label: "Last 90 days" },
                  { id: "custom", label: "Custom range" },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetClick(preset.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                    range === preset.id
                      ? "bg-primary text-white shadow-xs"
                      : "border border-border bg-background text-foreground/85 hover:bg-secondary"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
            {(data.filterOptions.customers?.length ?? 0) > 0 && (
              <div>
                <label
                  htmlFor="report-customer-filter"
                  className="mb-1 block text-xs font-semibold text-muted-foreground"
                >
                  Customer
                </label>
                <select
                  id="report-customer-filter"
                  value={customerId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomerId(val);
                    setBranchId("");
                    navigateWithFilters({ customerId: val, branchId: "" });
                  }}
                  className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none sm:w-44"
                >
                  <option value="">All Customers</option>
                  {data.filterOptions.customers?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {visibleBranches.length > 0 && (
              <div>
                <label
                  htmlFor="report-branch-filter"
                  className="mb-1 block text-xs font-semibold text-muted-foreground"
                >
                  Branch
                </label>
                <select
                  id="report-branch-filter"
                  value={branchId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBranchId(val);
                    navigateWithFilters({ branchId: val });
                  }}
                  className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none sm:w-44"
                >
                  <option value="">All Branches</option>
                  {visibleBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="report-employee-filter"
                className="mb-1 block text-xs font-semibold text-muted-foreground"
              >
                Employee
              </label>
              <select
                id="report-employee-filter"
                value={employeeId}
                onChange={(e) => {
                  const val = e.target.value;
                  setEmployeeId(val);
                  navigateWithFilters({ employeeId: val });
                }}
                className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none sm:w-48"
              >
                <option value="">All Employees</option>
                {data.filterOptions.employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-project-filter"
                className="mb-1 block text-xs font-semibold text-muted-foreground"
              >
                Project
              </label>
              <select
                id="report-project-filter"
                value={projectId}
                onChange={(e) => {
                  const val = e.target.value;
                  setProjectId(val);
                  navigateWithFilters({ projectId: val });
                }}
                className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none sm:w-48"
              >
                <option value="">All Projects</option>
                {data.filterOptions.projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        {range === "custom" && (
          <form
            onSubmit={handleApplyCustom}
            className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4"
          >
            <div>
              <label
                htmlFor="report-from-date"
                className="mb-1 block text-xs font-semibold text-muted-foreground"
              >
                From Date
              </label>
              <input
                id="report-from-date"
                type="date"
                required
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="report-to-date"
                className="mb-1 block text-xs font-semibold text-muted-foreground"
              >
                To Date
              </label>
              <input
                id="report-to-date"
                type="date"
                required
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
            >
              Apply Custom Range
            </button>
          </form>
        )}
      </section>

      {/* Summary KPI cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-2xl border border-border bg-white p-5 shadow-xs"
            >
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                  {card.value}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {card.sub}
                </p>
              </div>
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.tone}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Compact Project Performance & Employee Workload Report Cards */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Compact Project Performance Report Card */}
        <article className="flex flex-col justify-between rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-accent">
                  <FolderKanban className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Project Performance Report
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Completion progress, overdue status, and deadlines.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground/85">
                {totalProjectsTracked} project
                {totalProjectsTracked === 1 ? "" : "s"}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Projects
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">
                  {totalProjectsTracked}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Avg Completion
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">
                  {avgProjectCompletion}%
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  With Overdue
                </p>
                <p
                  className={`mt-1 text-lg font-bold ${
                    projectsWithOverdue > 0
                      ? "text-destructive"
                      : "text-foreground"
                  }`}
                >
                  {projectsWithOverdue}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
            <span className="text-[11px] text-muted-foreground">
              {data.projectPerformance.length > 0
                ? `${data.summary.completedTasks} completed · ${data.summary.pendingTasks} pending tasks`
                : "No projects matched filters"}
            </span>
            <button
              type="button"
              onClick={() => setActiveDetailModal("projects")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/60 hover:bg-secondary"
            >
              <BarChart3 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              View Detailed Analytics
            </button>
          </div>
        </article>

        {/* Compact Employee Workload Report Card */}
        <article className="flex flex-col justify-between rounded-2xl border border-border bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-accent">
                  <Users className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Employee Workload Report
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Assignment balance, priority load, and overdue tasks.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground/85">
                {totalEmployeesTracked} employee
                {totalEmployeesTracked === 1 ? "" : "s"}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Assigned Members
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">
                  {activeAssigneesCount}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Heavy Load
                </p>
                <p
                  className={`mt-1 text-lg font-bold ${
                    heavyLoadEmployeesCount > 0
                      ? "text-destructive"
                      : "text-foreground"
                  }`}
                >
                  {heavyLoadEmployeesCount}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Overdue Tasks
                </p>
                <p
                  className={`mt-1 text-lg font-bold ${
                    totalEmployeeOverdue > 0
                      ? "text-destructive"
                      : "text-foreground"
                  }`}
                >
                  {totalEmployeeOverdue}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
            <span className="text-[11px] text-muted-foreground">
              {totalEmployeesTracked > 0
                ? "Tracks open assignment share across team members"
                : "No employees matched filters"}
            </span>
            <button
              type="button"
              onClick={() => setActiveDetailModal("workload")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-accent/60 hover:bg-secondary"
            >
              <BarChart3 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              View Detailed Analytics
            </button>
          </div>
        </article>
      </section>

      {/* Detailed Analytics Modal */}
      {activeDetailModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activeDetailModal === "projects"
              ? "Project Performance Detailed Analytics"
              : "Employee Workload Detailed Analytics"
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={() => setActiveDetailModal(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-white px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {activeDetailModal === "projects"
                    ? "Project Performance — Detailed Analytics"
                    : "Employee Workload — Detailed Analytics"}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {data.range.label} ({data.range.from} to {data.range.to})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailModal(null)}
                aria-label="Close detailed analytics"
                className="rounded-xl border border-border bg-background p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-5">
              {activeDetailModal === "projects" ? (
                <>
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <ProjectComparisonChart data={data.projectPerformance} />
                    <TasksByStatusReportChart data={data.tasksByStatus} />
                  </div>
                  <TasksByPriorityReportChart data={data.tasksByPriority} />

                  <section className="rounded-2xl border border-border bg-white shadow-xs">
                    <div className="flex flex-col gap-2 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-foreground">
                          Project Performance Breakdown
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Task totals, completion rates, overdue counts, and
                          deadlines per project.
                        </p>
                      </div>
                      <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground/85">
                        {data.projectPerformance.length} project
                        {data.projectPerformance.length === 1 ? "" : "s"}
                      </span>
                    </div>

                    {data.projectPerformance.length === 0 ? (
                      <div className="px-6 py-12 text-center text-xs text-muted-foreground">
                        No project records matched the current date range and
                        filters.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-border text-left text-xs">
                          <thead className="bg-background text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                            <tr>
                              <th className="px-5 py-3">Project Name</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3 text-right">
                                Total Tasks
                              </th>
                              <th className="px-4 py-3 text-right">
                                Completed
                              </th>
                              <th className="px-4 py-3 text-right">Pending</th>
                              <th className="px-4 py-3 text-right">Overdue</th>
                              <th className="px-4 py-3">Completion %</th>
                              <th className="px-5 py-3">Deadline</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border bg-white">
                            {data.projectPerformance.map((proj) => (
                              <tr
                                key={proj.projectId}
                                className="hover:bg-background"
                              >
                                <td className="px-5 py-3.5">
                                  <Link
                                    href={`/admin/projects/${proj.projectId}`}
                                    className="font-semibold text-foreground hover:text-accent"
                                  >
                                    {proj.projectName}
                                  </Link>
                                </td>
                                <td className="px-4 py-3.5">
                                  <ProjectStatusBadge status={proj.status} />
                                </td>
                                <td className="px-4 py-3.5 text-right font-semibold text-foreground">
                                  {proj.totalTasks}
                                </td>
                                <td className="px-4 py-3.5 text-right font-medium text-success">
                                  {proj.completedTasks}
                                </td>
                                <td className="px-4 py-3.5 text-right font-medium text-foreground/85">
                                  {proj.pendingTasks}
                                </td>
                                <td className="px-4 py-3.5 text-right">
                                  <span
                                    className={
                                      proj.overdueTasks > 0
                                        ? "font-semibold text-destructive"
                                        : "text-muted-foreground"
                                    }
                                  >
                                    {proj.overdueTasks}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5">
                                  <div className="flex items-center gap-2.5">
                                    <div className="h-2 w-24 overflow-hidden rounded-full bg-secondary">
                                      <div
                                        className="h-full rounded-full bg-primary"
                                        style={{
                                          width: `${proj.completionPercentage}%`,
                                        }}
                                      />
                                    </div>
                                    <span className="font-semibold text-foreground">
                                      {proj.completionPercentage}%
                                    </span>
                                  </div>
                                </td>
                                <td className="px-5 py-3.5 text-muted-foreground">
                                  {proj.deadline ?? "No deadline"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              ) : (
                <>
                  <EmployeeWorkloadComparisonChart
                    data={data.employeeWorkload}
                  />

                  <section className="rounded-2xl border border-border bg-white shadow-xs">
                    <div className="border-b border-border p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-foreground">
                            Employee Workload Breakdown
                          </h3>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            Open assignment load, priority concentration, and
                            overdue exposure per employee.
                          </p>
                        </div>
                        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground/85">
                          {data.employeeWorkload.length} employee
                          {data.employeeWorkload.length === 1 ? "" : "s"}
                        </span>
                      </div>

                      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-border bg-secondary px-3.5 py-2.5 text-xs text-foreground">
                        <Info
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                        <p>
                          <strong>How Workload % works:</strong> Open Load %
                          shows each employee&apos;s share of all open tasks (To
                          Do, In Progress, In Review) within the current filter
                          scope. Task counts track assignment balance and
                          urgency, not individual productivity or hours worked.
                        </p>
                      </div>
                    </div>

                    {data.employeeWorkload.length === 0 ? (
                      <div className="px-6 py-12 text-center text-xs text-muted-foreground">
                        No employee records matched the current filters.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-border text-left text-xs">
                          <thead className="bg-background text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                            <tr>
                              <th className="px-5 py-3">Employee</th>
                              <th className="px-4 py-3 text-right">Assigned</th>
                              <th className="px-4 py-3 text-right">Completed</th>
                              <th className="px-4 py-3 text-right">Pending</th>
                              <th className="px-4 py-3 text-right">
                                In Progress
                              </th>
                              <th className="px-4 py-3 text-right">Overdue</th>
                              <th className="px-4 py-3 text-right">
                                High / Urgent
                              </th>
                              <th className="px-5 py-3">Open Load Share</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border bg-white">
                            {data.employeeWorkload.map((emp) => (
                              <tr
                                key={emp.employeeId}
                                className="hover:bg-background"
                              >
                                <td className="px-5 py-3.5">
                                  <Link
                                    href={`/admin/employees/${emp.employeeId}`}
                                    className="font-semibold text-foreground hover:text-accent"
                                  >
                                    {emp.employeeName}
                                  </Link>
                                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                                    <span>{emp.employeeEmail}</span>
                                    {!emp.isActive && (
                                      <span className="rounded bg-secondary px-1.5 py-0.2 text-[10px] font-medium text-muted-foreground">
                                        Inactive
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 text-right font-semibold text-foreground">
                                  {emp.assignedTasks}
                                </td>
                                <td className="px-4 py-3.5 text-right font-medium text-success">
                                  {emp.completedTasks}
                                </td>
                                <td className="px-4 py-3.5 text-right font-medium text-foreground/85">
                                  {emp.pendingTasks}
                                </td>
                                <td className="px-4 py-3.5 text-right font-medium text-foreground">
                                  {emp.inProgressTasks}
                                </td>
                                <td className="px-4 py-3.5 text-right">
                                  <span
                                    className={
                                      emp.overdueTasks > 0
                                        ? "font-semibold text-destructive"
                                        : "text-muted-foreground"
                                    }
                                  >
                                    {emp.overdueTasks}
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 text-right font-medium text-foreground">
                                  {emp.highPriorityTasks}
                                </td>
                                <td className="px-5 py-3.5">
                                  <div className="flex items-center gap-2.5">
                                    <div className="h-2 w-20 overflow-hidden rounded-full bg-secondary">
                                      <div
                                        className="h-full rounded-full bg-primary"
                                        style={{
                                          width: `${emp.workloadSharePercent}%`,
                                        }}
                                      />
                                    </div>
                                    <span className="w-9 font-semibold text-foreground">
                                      {emp.workloadSharePercent}%
                                    </span>
                                    <WorkloadLevelBadge
                                      level={emp.workloadLevel}
                                    />
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
