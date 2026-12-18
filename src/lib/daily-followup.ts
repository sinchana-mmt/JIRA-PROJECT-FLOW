import "server-only";
import { FollowUpStatus, Role, type Prisma } from "@prisma/client";
import type { AttachmentItem } from "@/lib/collaboration";
import { prisma } from "@/lib/prisma";

export function getServerTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export async function getWorkspaceFollowUpSettings(): Promise<{
  allowBackdatedFollowups: boolean;
}> {
  const settings = await prisma.workspaceSettings.findUnique({
    where: { id: "default" },
    select: { allowBackdatedFollowups: true },
  });

  return {
    allowBackdatedFollowups: settings?.allowBackdatedFollowups ?? false,
  };
}

export interface EmployeeFollowUpProjectOption {
  id: string;
  name: string;
  status: string;
}

export interface EmployeeFollowUpTaskOption {
  id: string;
  issueKey: string;
  title: string;
  projectId: string;
  status: string;
}

export interface DailyFollowUpListItem {
  id: string;
  entryDate: string;
  employee: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  project: {
    id: string;
    name: string;
  };
  task: {
    id: string;
    issueKey: string;
    title: string;
  } | null;
  reportedIssue: string | null;
  workCompleted: string;
  workInProgress: string | null;
  issuesFaced: string | null;
  blockers: string | null;
  followUpRequired: string | null;
  tomorrowsPlan: string | null;
  timeSpentMinutes: number | null;
  additionalNotes: string | null;
  status: FollowUpStatus;
  adminNote: string | null;
  reviewedBy: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  reviewedAt: string | null;
  createdAt: string;
  attachments: AttachmentItem[];
}

const followUpSelect = {
  id: true,
  entryDate: true,
  reportedIssue: true,
  workCompleted: true,
  workInProgress: true,
  issuesFaced: true,
  blockers: true,
  followUpRequired: true,
  tomorrowsPlan: true,
  timeSpentMinutes: true,
  additionalNotes: true,
  status: true,
  adminNote: true,
  reviewedAt: true,
  createdAt: true,
  employee: {
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
    },
  },
  reviewedBy: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
  project: {
    select: {
      id: true,
      name: true,
    },
  },
  task: {
    select: {
      id: true,
      issueKey: true,
      title: true,
    },
  },
  attachments: {
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      filename: true,
      mimeType: true,
      fileSize: true,
      createdAt: true,
      uploader: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
    },
  },
} satisfies Prisma.DailyFollowUpSelect;

type FollowUpRow = Prisma.DailyFollowUpGetPayload<{
  select: typeof followUpSelect;
}>;

function serializeFollowUp(row: FollowUpRow): DailyFollowUpListItem {
  return {
    id: row.id,
    entryDate: row.entryDate.toISOString().slice(0, 10),
    employee: row.employee,
    project: row.project,
    task: row.task,
    reportedIssue: row.reportedIssue,
    workCompleted: row.workCompleted,
    workInProgress: row.workInProgress,
    issuesFaced: row.issuesFaced,
    blockers: row.blockers,
    followUpRequired: row.followUpRequired,
    tomorrowsPlan: row.tomorrowsPlan,
    timeSpentMinutes: row.timeSpentMinutes,
    additionalNotes: row.additionalNotes,
    status: row.status,
    adminNote: row.adminNote,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    attachments: row.attachments,
  };
}

export async function getEmployeeDailyFollowUpWorkspace(
  employeeId: string,
): Promise<{
  todayIso: string;
  allowBackdatedFollowups: boolean;
  projects: EmployeeFollowUpProjectOption[];
  tasks: EmployeeFollowUpTaskOption[];
  entries: DailyFollowUpListItem[];
}> {
  const todayIso = getServerTodayIso();

  const [settings, projects, tasks, rows] = await Promise.all([
    getWorkspaceFollowUpSettings(),
    prisma.project.findMany({
      where: {
        OR: [
          { members: { some: { userId: employeeId } } },
          { tasks: { some: { assigneeId: employeeId } } },
        ],
      },
      select: { id: true, name: true, status: true },
      orderBy: [{ name: "asc" }],
    }),
    prisma.task.findMany({
      where: { assigneeId: employeeId },
      select: {
        id: true,
        issueKey: true,
        title: true,
        projectId: true,
        status: true,
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
    prisma.dailyFollowUp.findMany({
      where: { employeeId },
      select: followUpSelect,
      orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
      take: 30,
    }),
  ]);

  return {
    todayIso,
    allowBackdatedFollowups: settings.allowBackdatedFollowups,
    projects,
    tasks,
    entries: rows.map(serializeFollowUp),
  };
}

export interface AdminFollowUpFilters {
  q?: string;
  employeeId?: string;
  projectId?: string;
  status?: string;
  blockersOnly?: boolean;
  date?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminFollowUpDashboardData {
  todayIso: string;
  allowBackdatedFollowups: boolean;
  summary: {
    totalFiltered: number;
    submittedToday: number;
    withBlockers: number;
    needsFollowUp: number;
    totalMinutesLogged: number;
    missingTodayEmployees: Array<{
      id: string;
      name: string | null;
      email: string;
    }>;
  };
  entries: DailyFollowUpListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  filterOptions: {
    employees: Array<{ id: string; label: string }>;
    projects: Array<{ id: string; label: string }>;
  };
}

export async function getAdminDailyFollowUpsDashboard(
  filters: AdminFollowUpFilters = {},
): Promise<AdminFollowUpDashboardData> {
  const todayIso = getServerTodayIso();
  const todayDate = new Date(`${todayIso}T00:00:00.000Z`);

  const q = filters.q?.trim() || "";
  const employeeId = filters.employeeId?.trim() || "";
  const projectId = filters.projectId?.trim() || "";
  const statusParam = filters.status?.trim() || "";
  const dateParam = filters.date?.trim() || "";
  const blockersOnly = Boolean(filters.blockersOnly);
  const pageSize = Math.min(Math.max(filters.pageSize ?? 12, 1), 30);
  const requestedPage = Math.max(filters.page ?? 1, 1);

  const validStatuses = new Set<string>(Object.values(FollowUpStatus));
  const statusFilter = validStatuses.has(statusParam)
    ? (statusParam as FollowUpStatus)
    : null;

  const parsedDate =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? new Date(`${dateParam}T00:00:00.000Z`)
      : null;

  const where: Prisma.DailyFollowUpWhereInput = {
    ...(employeeId ? { employeeId } : {}),
    ...(projectId ? { projectId } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(parsedDate && !Number.isNaN(parsedDate.getTime())
      ? { entryDate: parsedDate }
      : {}),
    ...(blockersOnly
      ? {
          OR: [
            { blockers: { not: null } },
            { issuesFaced: { not: null } },
            { followUpRequired: { not: null } },
          ],
        }
      : {}),
    ...(q
      ? {
          OR: [
            { workCompleted: { contains: q, mode: "insensitive" } },
            { workInProgress: { contains: q, mode: "insensitive" } },
            { issuesFaced: { contains: q, mode: "insensitive" } },
            { blockers: { contains: q, mode: "insensitive" } },
            { followUpRequired: { contains: q, mode: "insensitive" } },
            { reportedIssue: { contains: q, mode: "insensitive" } },
            { employee: { name: { contains: q, mode: "insensitive" } } },
            { project: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [
    settings,
    total,
    submittedToday,
    withBlockers,
    needsFollowUp,
    timeAggregate,
    activeEmployees,
    todayEmployeeIds,
    allProjects,
  ] = await Promise.all([
    getWorkspaceFollowUpSettings(),
    prisma.dailyFollowUp.count({ where }),
    prisma.dailyFollowUp.count({ where: { entryDate: todayDate } }),
    prisma.dailyFollowUp.count({
      where: { ...where, blockers: { not: null } },
    }),
    prisma.dailyFollowUp.count({
      where: {
        ...where,
        OR: [
          { status: FollowUpStatus.FOLLOW_UP_NEEDED },
          { followUpRequired: { not: null } },
        ],
      },
    }),
    prisma.dailyFollowUp.aggregate({
      where,
      _sum: { timeSpentMinutes: true },
    }),
    prisma.user.findMany({
      where: { role: Role.EMPLOYEE, isActive: true, deletedAt: null },
      select: { id: true, name: true, email: true },
      orderBy: [{ name: "asc" }],
    }),
    prisma.dailyFollowUp.findMany({
      where: { entryDate: todayDate },
      select: { employeeId: true },
      distinct: ["employeeId"],
    }),
    prisma.project.findMany({
      select: { id: true, name: true },
      orderBy: [{ name: "asc" }],
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const rows = await prisma.dailyFollowUp.findMany({
    where,
    select: followUpSelect,
    orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  const submittedTodaySet = new Set(todayEmployeeIds.map((r) => r.employeeId));
  const missingTodayEmployees = activeEmployees.filter(
    (emp) => !submittedTodaySet.has(emp.id),
  );

  return {
    todayIso,
    allowBackdatedFollowups: settings.allowBackdatedFollowups,
    summary: {
      totalFiltered: total,
      submittedToday,
      withBlockers,
      needsFollowUp,
      totalMinutesLogged: timeAggregate._sum.timeSpentMinutes ?? 0,
      missingTodayEmployees,
    },
    entries: rows.map(serializeFollowUp),
    total,
    page,
    pageSize,
    totalPages,
    filterOptions: {
      employees: activeEmployees.map((e) => ({
        id: e.id,
        label: e.name ?? e.email,
      })),
      projects: allProjects.map((p) => ({
        id: p.id,
        label: p.name,
      })),
    },
  };
}

export async function getAdminDailyFollowUpDetail(
  followUpId: string,
): Promise<DailyFollowUpListItem | null> {
  const row = await prisma.dailyFollowUp.findUnique({
    where: { id: followUpId },
    select: followUpSelect,
  });

  return row ? serializeFollowUp(row) : null;
}
