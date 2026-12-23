import { ProjectStatus, TaskPriority, TaskStatus } from "@prisma/client";

export type ReportDatePreset = "7d" | "30d" | "90d" | "custom";

export interface ReportFilterInput {
  range?: string | null;
  from?: string | null;
  to?: string | null;
  employeeId?: string | null;
  projectId?: string | null;
  customerId?: string | null;
  branchId?: string | null;
}

export interface ResolvedReportRange {
  preset: ReportDatePreset;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  start: Date;
  end: Date;
  label: string;
}

export interface ReportSummaryMetrics {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  taskCompletionRate: number;
}

export interface CompletionTrendPoint {
  label: string;
  completed: number;
  created: number;
}

export interface OverdueTrendPoint {
  label: string;
  newlyOverdue: number;
  openOverdue: number;
}

export interface StatusDistributionItem {
  status: TaskStatus;
  label: string;
  count: number;
  color: string;
}

export interface PriorityDistributionItem {
  priority: TaskPriority;
  label: string;
  count: number;
  color: string;
}

export interface EmployeeWorkloadReportRow {
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  isActive: boolean;
  assignedTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  highPriorityTasks: number;
  /**
   * Share (%) of total active open tasks (TODO + IN_PROGRESS + IN_REVIEW) across
   * the filtered result set, with balanced load guidance.
   */
  workloadSharePercent: number;
  workloadLevel: "Light" | "Balanced" | "Heavy" | "No Open Load";
}

export interface ProjectPerformanceReportRow {
  projectId: string;
  projectName: string;
  status: ProjectStatus;
  deadline: string | null;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionPercentage: number;
}

export interface ReportFilterOption {
  id: string;
  label: string;
  customerId?: string | null;
}

export interface AdminReportsData {
  generatedAt: string;
  range: {
    preset: ReportDatePreset;
    from: string;
    to: string;
    label: string;
  };
  filters: {
    employeeId: string | null;
    employeeName: string | null;
    projectId: string | null;
    projectName: string | null;
    customerId: string | null;
    customerName: string | null;
    branchId: string | null;
    branchName: string | null;
  };
  summary: ReportSummaryMetrics;
  employeeWorkload: EmployeeWorkloadReportRow[];
  projectPerformance: ProjectPerformanceReportRow[];
  completionTrend: CompletionTrendPoint[];
  overdueTrend: OverdueTrendPoint[];
  tasksByStatus: StatusDistributionItem[];
  tasksByPriority: PriorityDistributionItem[];
  filterOptions: {
    employees: ReportFilterOption[];
    projects: ReportFilterOption[];
    customers?: ReportFilterOption[];
    branches?: ReportFilterOption[];
  };
}

export interface EmployeeSelfReportData {
  generatedAt: string;
  employeeName: string;
  range: {
    preset: ReportDatePreset;
    from: string;
    to: string;
    label: string;
  };
  summary: {
    assignedProjects: number;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
    highPriorityTasks: number;
    completionRate: number;
  };
  completionTrend: CompletionTrendPoint[];
  overdueTrend: OverdueTrendPoint[];
  tasksByStatus: StatusDistributionItem[];
  tasksByPriority: PriorityDistributionItem[];
}

export interface RawReportProject {
  id: string;
  name: string;
  status: ProjectStatus;
  deadline: Date | null;
  createdAt: Date;
}

export interface RawReportTask {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string;
  assigneeId: string | null;
  dueDate: Date | null;
  createdAt: Date;
  completedAt: Date | null;
}

export interface RawReportEmployee {
  id: string;
  name: string | null;
  email: string;
  isActive: boolean;
}

const VALID_PRESETS = new Set<ReportDatePreset>(["7d", "30d", "90d", "custom"]);

function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0),
  );
}

function endOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      23,
      59,
      59,
      999,
    ),
  );
}

function formatIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseIsoDay(raw: string | null | undefined): Date | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return null;
  }
  const parsed = new Date(`${raw.trim()}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function resolveReportDateRange(
  input: Pick<ReportFilterInput, "range" | "from" | "to">,
  now: Date = new Date(),
): ResolvedReportRange {
  const todayEnd = endOfUtcDay(now);
  const todayStart = startOfUtcDay(now);

  const requestedPreset = input.range?.trim() as ReportDatePreset | undefined;
  const preset: ReportDatePreset =
    requestedPreset && VALID_PRESETS.has(requestedPreset)
      ? requestedPreset
      : "30d";

  if (preset === "custom") {
    const parsedFrom = parseIsoDay(input.from);
    const parsedTo = parseIsoDay(input.to);
    if (parsedFrom && parsedTo) {
      const [first, second] =
        parsedFrom.getTime() <= parsedTo.getTime()
          ? [parsedFrom, parsedTo]
          : [parsedTo, parsedFrom];
      const start = startOfUtcDay(first);
      const end = endOfUtcDay(second);
      const fromStr = formatIsoDay(start);
      const toStr = formatIsoDay(end);
      return {
        preset: "custom",
        from: fromStr,
        to: toStr,
        start,
        end,
        label: `Custom (${fromStr} to ${toStr})`,
      };
    }
  }

  const days = preset === "7d" ? 7 : preset === "90d" ? 90 : 30;
  const normalizedPreset: ReportDatePreset =
    preset === "7d" ? "7d" : preset === "90d" ? "90d" : "30d";
  const start = new Date(todayStart);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  return {
    preset: normalizedPreset,
    from: formatIsoDay(start),
    to: formatIsoDay(todayEnd),
    start,
    end: todayEnd,
    label: `Last ${days} days`,
  };
}

function formatBucketLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

interface TimeBucket {
  startMs: number;
  endMs: number;
  label: string;
}

function buildTimeBuckets(rangeStart: Date, rangeEnd: Date): TimeBucket[] {
  const totalDays = Math.max(
    1,
    Math.ceil(
      (rangeEnd.getTime() - rangeStart.getTime() + 1) / (24 * 60 * 60 * 1000),
    ),
  );
  const stepDays = totalDays <= 14 ? 1 : totalDays <= 45 ? 3 : 7;

  const buckets: TimeBucket[] = [];
  let cursor = startOfUtcDay(rangeStart);

  while (cursor.getTime() <= rangeEnd.getTime()) {
    const bucketEnd = new Date(cursor);
    bucketEnd.setUTCDate(bucketEnd.getUTCDate() + stepDays - 1);
    const cappedEnd = endOfUtcDay(
      bucketEnd.getTime() > rangeEnd.getTime() ? rangeEnd : bucketEnd,
    );

    buckets.push({
      startMs: cursor.getTime(),
      endMs: cappedEnd.getTime(),
      label: formatBucketLabel(cursor),
    });

    const next = new Date(cursor);
    next.setUTCDate(next.getUTCDate() + stepDays);
    cursor = next;
  }

  return buckets;
}

export function buildTrendSeries(
  tasks: RawReportTask[],
  rangeStart: Date,
  rangeEnd: Date,
  now: Date = new Date(),
): {
  completionTrend: CompletionTrendPoint[];
  overdueTrend: OverdueTrendPoint[];
} {
  const buckets = buildTimeBuckets(rangeStart, rangeEnd);
  const effectiveNowMs = Math.min(now.getTime(), rangeEnd.getTime());

  const completionTrend: CompletionTrendPoint[] = buckets.map((bucket) => {
    let completed = 0;
    let created = 0;

    for (const task of tasks) {
      const createdMs = task.createdAt.getTime();
      if (createdMs >= bucket.startMs && createdMs <= bucket.endMs) {
        created += 1;
      }
      if (task.completedAt) {
        const completedMs = task.completedAt.getTime();
        if (completedMs >= bucket.startMs && completedMs <= bucket.endMs) {
          completed += 1;
        }
      }
    }

    return {
      label: bucket.label,
      completed,
      created,
    };
  });

  const overdueTrend: OverdueTrendPoint[] = buckets.map((bucket) => {
    let newlyOverdue = 0;
    let openOverdue = 0;
    const checkpointMs = Math.min(bucket.endMs, effectiveNowMs);

    for (const task of tasks) {
      if (!task.dueDate) continue;
      const dueMs = task.dueDate.getTime();
      const completedMs = task.completedAt?.getTime() ?? null;

      if (
        dueMs >= bucket.startMs &&
        dueMs <= bucket.endMs &&
        dueMs < effectiveNowMs &&
        (completedMs === null || completedMs > dueMs)
      ) {
        newlyOverdue += 1;
      }

      if (
        dueMs < checkpointMs &&
        task.status !== TaskStatus.DONE &&
        (completedMs === null || completedMs > checkpointMs)
      ) {
        openOverdue += 1;
      }
    }

    return {
      label: bucket.label,
      newlyOverdue,
      openOverdue,
    };
  });

  return { completionTrend, overdueTrend };
}

export function buildDistributions(tasks: RawReportTask[]): {
  tasksByStatus: StatusDistributionItem[];
  tasksByPriority: PriorityDistributionItem[];
} {
  const statusCounts: Record<TaskStatus, number> = {
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    DONE: 0,
  };
  const priorityCounts: Record<TaskPriority, number> = {
    LOW: 0,
    MEDIUM: 0,
    HIGH: 0,
    URGENT: 0,
  };

  for (const task of tasks) {
    statusCounts[task.status] += 1;
    priorityCounts[task.priority] += 1;
  }

  return {
    tasksByStatus: [
      { status: TaskStatus.TODO, label: "To Do", count: statusCounts.TODO, color: "#777168" },
      {
        status: TaskStatus.IN_PROGRESS,
        label: "In Progress",
        count: statusCounts.IN_PROGRESS,
        color: "#211C17",
      },
      {
        status: TaskStatus.IN_REVIEW,
        label: "In Review",
        count: statusCounts.IN_REVIEW,
        color: "#D6AD59",
      },
      { status: TaskStatus.DONE, label: "Done", count: statusCounts.DONE, color: "#758E7B" },
    ],
    tasksByPriority: [
      { priority: TaskPriority.LOW, label: "Low", count: priorityCounts.LOW, color: "#777168" },
      {
        priority: TaskPriority.MEDIUM,
        label: "Medium",
        count: priorityCounts.MEDIUM,
        color: "#211C17",
      },
      { priority: TaskPriority.HIGH, label: "High", count: priorityCounts.HIGH, color: "#D6AD59" },
      {
        priority: TaskPriority.URGENT,
        label: "Urgent",
        count: priorityCounts.URGENT,
        color: "#B96B59",
      },
    ],
  };
}

export function classifyWorkloadLevel(
  openTasks: number,
  sharePercent: number,
  activeEmployeeCount: number,
): EmployeeWorkloadReportRow["workloadLevel"] {
  if (openTasks === 0) return "No Open Load";
  const equalShare =
    activeEmployeeCount > 0 ? 100 / activeEmployeeCount : 100;
  if (sharePercent > Math.max(equalShare * 1.4, 45)) {
    return "Heavy";
  }
  if (sharePercent < Math.max(equalShare * 0.6, 15)) {
    return "Light";
  }
  return "Balanced";
}

export function buildAdminReportDataset(params: {
  range: ResolvedReportRange;
  projects: RawReportProject[];
  tasks: RawReportTask[];
  employees: RawReportEmployee[];
  filterOptions: {
    employees: ReportFilterOption[];
    projects: ReportFilterOption[];
    customers?: ReportFilterOption[];
    branches?: ReportFilterOption[];
  };
  appliedEmployeeId: string | null;
  appliedProjectId: string | null;
  appliedCustomerId?: string | null;
  appliedBranchId?: string | null;
  now?: Date;
}): AdminReportsData {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();

  const totalProjects = params.projects.length;
  const activeProjects = params.projects.filter(
    (p) =>
      p.status === ProjectStatus.ACTIVE ||
      p.status === ProjectStatus.IN_PROGRESS,
  ).length;
  const completedProjects = params.projects.filter(
    (p) => p.status === ProjectStatus.COMPLETED,
  ).length;

  let completedTasks = 0;
  let inProgressTasks = 0;
  let overdueTasks = 0;

  for (const task of params.tasks) {
    if (task.status === TaskStatus.DONE) {
      completedTasks += 1;
    } else {
      if (task.status === TaskStatus.IN_PROGRESS) {
        inProgressTasks += 1;
      }
      if (task.dueDate && task.dueDate.getTime() < nowMs) {
        overdueTasks += 1;
      }
    }
  }

  const totalTasks = params.tasks.length;
  const pendingTasks = totalTasks - completedTasks;
  const taskCompletionRate =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  // Project Performance aggregation
  const tasksByProject = new Map<string, RawReportTask[]>();
  for (const task of params.tasks) {
    const list = tasksByProject.get(task.projectId) ?? [];
    list.push(task);
    tasksByProject.set(task.projectId, list);
  }

  const projectPerformance: ProjectPerformanceReportRow[] = params.projects.map(
    (project) => {
      const pTasks = tasksByProject.get(project.id) ?? [];
      const pCompleted = pTasks.filter(
        (t) => t.status === TaskStatus.DONE,
      ).length;
      const pPending = pTasks.length - pCompleted;
      const pOverdue = pTasks.filter(
        (t) =>
          t.status !== TaskStatus.DONE &&
          t.dueDate !== null &&
          t.dueDate.getTime() < nowMs,
      ).length;

      return {
        projectId: project.id,
        projectName: project.name,
        status: project.status,
        deadline: project.deadline ? formatIsoDay(project.deadline) : null,
        totalTasks: pTasks.length,
        completedTasks: pCompleted,
        pendingTasks: pPending,
        overdueTasks: pOverdue,
        completionPercentage:
          pTasks.length === 0
            ? 0
            : Math.round((pCompleted / pTasks.length) * 100),
      };
    },
  );

  // Employee Workload aggregation
  const tasksByEmployee = new Map<string, RawReportTask[]>();
  for (const task of params.tasks) {
    if (!task.assigneeId) continue;
    const list = tasksByEmployee.get(task.assigneeId) ?? [];
    list.push(task);
    tasksByEmployee.set(task.assigneeId, list);
  }

  const totalOpenAssignedTasks = params.tasks.filter(
    (t) => t.assigneeId !== null && t.status !== TaskStatus.DONE,
  ).length;
  const activeEmployeeCount = params.employees.filter((e) => e.isActive).length;

  const employeeWorkload: EmployeeWorkloadReportRow[] = params.employees.map(
    (employee) => {
      const eTasks = tasksByEmployee.get(employee.id) ?? [];
      const assignedTasks = eTasks.length;
      const eCompleted = eTasks.filter(
        (t) => t.status === TaskStatus.DONE,
      ).length;
      const ePending = assignedTasks - eCompleted;
      const eInProgress = eTasks.filter(
        (t) => t.status === TaskStatus.IN_PROGRESS,
      ).length;
      const eOverdue = eTasks.filter(
        (t) =>
          t.status !== TaskStatus.DONE &&
          t.dueDate !== null &&
          t.dueDate.getTime() < nowMs,
      ).length;
      const eHighPriority = eTasks.filter(
        (t) =>
          t.priority === TaskPriority.HIGH ||
          t.priority === TaskPriority.URGENT,
      ).length;

      const workloadSharePercent =
        totalOpenAssignedTasks === 0
          ? 0
          : Math.round((ePending / totalOpenAssignedTasks) * 100);

      return {
        employeeId: employee.id,
        employeeName: employee.name ?? employee.email,
        employeeEmail: employee.email,
        isActive: employee.isActive,
        assignedTasks,
        completedTasks: eCompleted,
        pendingTasks: ePending,
        inProgressTasks: eInProgress,
        overdueTasks: eOverdue,
        highPriorityTasks: eHighPriority,
        workloadSharePercent,
        workloadLevel: classifyWorkloadLevel(
          ePending,
          workloadSharePercent,
          activeEmployeeCount,
        ),
      };
    },
  );

  const { completionTrend, overdueTrend } = buildTrendSeries(
    params.tasks,
    params.range.start,
    params.range.end,
    now,
  );
  const { tasksByStatus, tasksByPriority } = buildDistributions(params.tasks);

  const selectedEmployee = params.appliedEmployeeId
    ? params.filterOptions.employees.find(
        (e) => e.id === params.appliedEmployeeId,
      )?.label ?? null
    : null;
  const selectedProject = params.appliedProjectId
    ? params.filterOptions.projects.find(
        (p) => p.id === params.appliedProjectId,
      )?.label ?? null
    : null;

  const selectedCustomer = params.appliedCustomerId
    ? params.filterOptions.customers?.find(
        (c) => c.id === params.appliedCustomerId,
      )?.label ?? null
    : null;
  const selectedBranch = params.appliedBranchId
    ? params.filterOptions.branches?.find(
        (b) => b.id === params.appliedBranchId,
      )?.label ?? null
    : null;

  return {
    generatedAt: now.toISOString(),
    range: {
      preset: params.range.preset,
      from: params.range.from,
      to: params.range.to,
      label: params.range.label,
    },
    filters: {
      employeeId: params.appliedEmployeeId,
      employeeName: selectedEmployee,
      projectId: params.appliedProjectId,
      projectName: selectedProject,
      customerId: params.appliedCustomerId ?? null,
      customerName: selectedCustomer,
      branchId: params.appliedBranchId ?? null,
      branchName: selectedBranch,
    },
    summary: {
      totalProjects,
      activeProjects,
      completedProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      overdueTasks,
      taskCompletionRate,
    },
    employeeWorkload,
    projectPerformance,
    completionTrend,
    overdueTrend,
    tasksByStatus,
    tasksByPriority,
    filterOptions: params.filterOptions,
  };
}

export function buildEmployeeReportDataset(params: {
  employeeName: string;
  assignedProjectsCount: number;
  range: ResolvedReportRange;
  tasks: RawReportTask[];
  now?: Date;
}): EmployeeSelfReportData {
  const now = params.now ?? new Date();
  const nowMs = now.getTime();

  let completedTasks = 0;
  let inProgressTasks = 0;
  let overdueTasks = 0;
  let highPriorityTasks = 0;

  for (const task of params.tasks) {
    if (
      task.priority === TaskPriority.HIGH ||
      task.priority === TaskPriority.URGENT
    ) {
      highPriorityTasks += 1;
    }
    if (task.status === TaskStatus.DONE) {
      completedTasks += 1;
    } else {
      if (task.status === TaskStatus.IN_PROGRESS) {
        inProgressTasks += 1;
      }
      if (task.dueDate && task.dueDate.getTime() < nowMs) {
        overdueTasks += 1;
      }
    }
  }

  const totalTasks = params.tasks.length;
  const pendingTasks = totalTasks - completedTasks;
  const completionRate =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const { completionTrend, overdueTrend } = buildTrendSeries(
    params.tasks,
    params.range.start,
    params.range.end,
    now,
  );
  const { tasksByStatus, tasksByPriority } = buildDistributions(params.tasks);

  return {
    generatedAt: now.toISOString(),
    employeeName: params.employeeName,
    range: {
      preset: params.range.preset,
      from: params.range.from,
      to: params.range.to,
      label: params.range.label,
    },
    summary: {
      assignedProjects: params.assignedProjectsCount,
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      overdueTasks,
      highPriorityTasks,
      completionRate,
    },
    completionTrend,
    overdueTrend,
    tasksByStatus,
    tasksByPriority,
  };
}
