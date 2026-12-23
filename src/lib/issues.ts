import "server-only";
import {
  IssueKind,
  IssuePriority,
  IssueStatus,
  IssueType,
  Prisma,
  Role,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getAttachmentsForTarget,
  type AttachmentItem,
} from "@/lib/collaboration";
import {
  getCustomerSelectOptions,
  type CustomerSelectOption,
} from "@/lib/customers";

export type IssueTypeFilter = "all" | IssueType;
export type IssuePriorityFilter = "all" | IssuePriority;
export type IssueStatusFilter = "all" | IssueStatus;
export type IssueScope = "all" | "mine" | "department";

export interface IssueViewer {
  id: string;
  role: Role;
  departmentId?: string | null;
}

export interface IssueSummaryItem {
  id: string;
  ticketKey: string;
  title: string;
  issueType: IssueType;
  priority: IssuePriority;
  status: IssueStatus;
  createdAt: Date;
  updatedAt: Date;
  department: { id: string; name: string } | null;
  customer: { id: string; customerCode: string; name: string } | null;
  branch: { id: string; branchCode: string; name: string; city: string | null } | null;
  project: { id: string; name: string } | null;
  task: { id: string; title: string } | null;
  reportedBy: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
  assignedTo: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
  notesCount: number;
  attachmentsCount: number;
  isPendingAttention: boolean;
}

export interface IssueDetailResult {
  issue: {
    id: string;
    ticketKey: string;
    title: string;
    description: string;
    issueType: IssueType;
    priority: IssuePriority;
    status: IssueStatus;
    notes: string | null;
    resolutionDetails: string | null;
    resolvedAt: Date | null;
    closedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    department: { id: string; name: string } | null;
    customer: { id: string; customerCode: string; name: string } | null;
    branch: { id: string; branchCode: string; name: string; city: string | null } | null;
    project: { id: string; name: string } | null;
    task: { id: string; title: string } | null;
    reportedBy: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
      role: Role;
      department: string | null;
    };
    assignedTo: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
      role: Role;
      department: string | null;
    } | null;
  };
  issueNotes: Array<{
    id: string;
    content: string;
    createdAt: Date;
    author: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
      role: Role;
    };
  }>;
  history: Array<{
    id: string;
    field: string;
    action: string;
    oldValue: string | null;
    newValue: string | null;
    createdAt: Date;
    actor: {
      id: string;
      name: string | null;
      email: string;
    };
  }>;
  attachments: AttachmentItem[];
  departmentMembers: Array<{
    id: string;
    name: string | null;
    email: string;
    employeeId: string | null;
    department: string | null;
  }>;
  permissions: {
    isAdmin: boolean;
    isReporter: boolean;
    isAssignee: boolean;
    isDepartmentMember: boolean;
    canManageTicket: boolean;
  };
}

export interface IssueFormOptions {
  departments: Array<{ id: string; name: string }>;
  customers: CustomerSelectOption[];
  projects: Array<{
    id: string;
    name: string;
    customerId: string | null;
    branchId: string | null;
  }>;
  tasks: Array<{ id: string; title: string; projectId: string }>;
  employees: Array<{
    id: string;
    name: string | null;
    email: string;
    employeeId: string | null;
    department: string | null;
    departmentId: string | null;
  }>;
}

export async function generateNextTicketKey(
  tx: Prisma.TransactionClient
): Promise<string> {
  const maxRows = await tx.$queryRaw<Array<{ maxNum: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("ticketKey" FROM 5) AS INTEGER)) AS "maxNum"
    FROM "Issue"
    WHERE "ticketKey" ~ '^TCK-[0-9]+$'
  `;
  const currentMax = Number(maxRows[0]?.maxNum ?? 0);
  const rows = await tx.$queryRaw<Array<{ lastNumber: number }>>`
    INSERT INTO "TaskCounter" ("id", "lastNumber")
    VALUES ('TCK', ${currentMax + 1})
    ON CONFLICT ("id")
    DO UPDATE SET "lastNumber" = GREATEST("TaskCounter"."lastNumber", ${currentMax}) + 1
    RETURNING "lastNumber"
  `;
  const nextSeq = rows[0]?.lastNumber ?? currentMax + 1;
  return `TCK-${String(nextSeq).padStart(3, "0")}`;
}

async function resolveViewerDepartmentId(
  viewer: IssueViewer
): Promise<string | null> {
  if (viewer.departmentId !== undefined) {
    return viewer.departmentId;
  }
  if (viewer.role === Role.ADMIN) return null;
  const user = await prisma.user.findUnique({
    where: { id: viewer.id },
    select: { departmentId: true },
  });
  return user?.departmentId ?? null;
}

export async function getIssueStatsSummary(viewer: IssueViewer) {
  const departmentId = await resolveViewerDepartmentId(viewer);

  const scopeWhere: Prisma.IssueWhereInput =
    viewer.role === Role.EMPLOYEE
      ? {
          kind: IssueKind.TICKET,
          OR: [
            { reportedById: viewer.id },
            { assignedToId: viewer.id },
            ...(departmentId ? [{ departmentId }] : []),
          ],
        }
      : { kind: IssueKind.TICKET };

  const [total, openCount, inProgressCount, waitingCount, criticalCount, resolvedCount] =
    await Promise.all([
      prisma.issue.count({ where: scopeWhere }),
      prisma.issue.count({
        where: {
          ...scopeWhere,
          status: { in: [IssueStatus.OPEN, IssueStatus.ASSIGNED] },
        },
      }),
      prisma.issue.count({
        where: { ...scopeWhere, status: IssueStatus.IN_PROGRESS },
      }),
      prisma.issue.count({
        where: { ...scopeWhere, status: IssueStatus.WAITING_FOR_EMPLOYEE },
      }),
      prisma.issue.count({
        where: {
          ...scopeWhere,
          priority: IssuePriority.CRITICAL,
          status: { notIn: [IssueStatus.RESOLVED, IssueStatus.CLOSED] },
        },
      }),
      prisma.issue.count({
        where: {
          ...scopeWhere,
          status: { in: [IssueStatus.RESOLVED, IssueStatus.CLOSED] },
        },
      }),
    ]);

  let deptQueueStats: {
    total: number;
    assignedToMe: number;
    pending: number;
    critical: number;
  } | null = null;

  if (viewer.role === Role.EMPLOYEE && departmentId) {
    const [dTotal, dMine, dPending, dCrit] = await Promise.all([
      prisma.issue.count({ where: { kind: IssueKind.TICKET, departmentId } }),
      prisma.issue.count({
        where: {
          kind: IssueKind.TICKET,
          departmentId,
          assignedToId: viewer.id,
          status: { notIn: [IssueStatus.RESOLVED, IssueStatus.CLOSED] },
        },
      }),
      prisma.issue.count({
        where: {
          kind: IssueKind.TICKET,
          departmentId,
          status: {
            in: [
              IssueStatus.OPEN,
              IssueStatus.ASSIGNED,
              IssueStatus.IN_PROGRESS,
              IssueStatus.WAITING_FOR_EMPLOYEE,
            ],
          },
        },
      }),
      prisma.issue.count({
        where: {
          kind: IssueKind.TICKET,
          departmentId,
          priority: IssuePriority.CRITICAL,
          status: { notIn: [IssueStatus.RESOLVED, IssueStatus.CLOSED] },
        },
      }),
    ]);
    deptQueueStats = {
      total: dTotal,
      assignedToMe: dMine,
      pending: dPending,
      critical: dCrit,
    };
  }

  return {
    total,
    openCount,
    inProgressCount,
    waitingCount,
    criticalCount,
    resolvedCount,
    departmentId,
    deptQueueStats,
  };
}

export async function listIssues(query: {
  viewer: IssueViewer;
  scope?: IssueScope;
  q?: string;
  issueType?: IssueTypeFilter;
  priority?: IssuePriorityFilter;
  status?: IssueStatusFilter;
  departmentId?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  assignedToId?: string;
  overdueOnly?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<{
  issues: IssueSummaryItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  viewerDepartmentId: string | null;
}> {
  const viewerDepartmentId = await resolveViewerDepartmentId(query.viewer);
  const q = query.q?.trim() ?? "";
  const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50);
  const requestedPage = Math.max(query.page ?? 1, 1);
  const scope: IssueScope = query.scope ?? "all";
  const overdueThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000);

  let visibilityWhere: Prisma.IssueWhereInput = {};
  if (query.viewer.role === Role.EMPLOYEE) {
    if (scope === "mine") {
      visibilityWhere = { reportedById: query.viewer.id };
    } else if (scope === "department") {
      visibilityWhere = viewerDepartmentId
        ? { departmentId: viewerDepartmentId }
        : { id: "__none__" };
    } else {
      visibilityWhere = {
        OR: [
          { reportedById: query.viewer.id },
          { assignedToId: query.viewer.id },
          ...(viewerDepartmentId ? [{ departmentId: viewerDepartmentId }] : []),
        ],
      };
    }
  }

  const where: Prisma.IssueWhereInput = {
    AND: [
      { kind: IssueKind.TICKET },
      visibilityWhere,
      ...(query.issueType && query.issueType !== "all"
        ? [{ issueType: query.issueType }]
        : []),
      ...(query.priority && query.priority !== "all"
        ? [{ priority: query.priority }]
        : []),
      ...(query.status && query.status !== "all"
        ? [{ status: query.status }]
        : []),
      ...(query.departmentId && query.departmentId !== "all"
        ? [{ departmentId: query.departmentId }]
        : []),
      ...(query.customerId && query.customerId !== "all"
        ? [{ customerId: query.customerId }]
        : []),
      ...(query.branchId && query.branchId !== "all"
        ? [{ branchId: query.branchId }]
        : []),
      ...(query.projectId && query.projectId !== "all"
        ? [{ projectId: query.projectId }]
        : []),
      ...(query.assignedToId && query.assignedToId !== "all"
        ? query.assignedToId === "unassigned"
          ? [{ assignedToId: null }]
          : [{ assignedToId: query.assignedToId }]
        : []),
      ...(query.overdueOnly
        ? [
            {
              status: { notIn: [IssueStatus.RESOLVED, IssueStatus.CLOSED] },
              OR: [
                { updatedAt: { lt: overdueThreshold } },
                { task: { dueDate: { lt: new Date() } } },
              ],
            },
          ]
        : []),
      ...(q
        ? [
            {
              OR: [
                { ticketKey: { contains: q, mode: "insensitive" as const } },
                { title: { contains: q, mode: "insensitive" as const } },
                { description: { contains: q, mode: "insensitive" as const } },
                { notes: { contains: q, mode: "insensitive" as const } },
                { customer: { name: { contains: q, mode: "insensitive" as const } } },
                { customer: { customerCode: { contains: q, mode: "insensitive" as const } } },
                { branch: { name: { contains: q, mode: "insensitive" as const } } },
                { branch: { branchCode: { contains: q, mode: "insensitive" as const } } },
              ],
            },
          ]
        : []),
    ],
  };

  const totalCount = await prisma.issue.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const rows = await prisma.issue.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      ticketKey: true,
      title: true,
      issueType: true,
      priority: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      department: { select: { id: true, name: true } },
      customer: { select: { id: true, customerCode: true, name: true } },
      branch: { select: { id: true, branchCode: true, name: true, city: true } },
      project: { select: { id: true, name: true } },
      task: { select: { id: true, title: true } },
      reportedBy: {
        select: { id: true, name: true, email: true, image: true },
      },
      assignedTo: {
        select: { id: true, name: true, email: true, image: true },
      },
      _count: {
        select: { issueNotes: true, attachments: true },
      },
    },
  });

  return {
    issues: rows.map((row) => ({
      id: row.id,
      ticketKey: row.ticketKey ?? row.id.slice(0, 8).toUpperCase(),
      title: row.title,
      issueType: row.issueType,
      priority: row.priority,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      department: row.department,
      customer: row.customer,
      branch: row.branch,
      project: row.project,
      task: row.task,
      reportedBy: row.reportedBy,
      assignedTo: row.assignedTo,
      notesCount: row._count.issueNotes,
      attachmentsCount: row._count.attachments,
      isPendingAttention:
        row.status !== IssueStatus.RESOLVED &&
        row.status !== IssueStatus.CLOSED &&
        row.updatedAt.getTime() < overdueThreshold.getTime(),
    })),
    totalCount,
    totalPages,
    currentPage,
    viewerDepartmentId,
  };
}

export function buildIssueIdentifierWhere(
  idOrKey: string
): Prisma.IssueWhereInput {
  const trimmed = decodeURIComponent(idOrKey).trim();
  const upper = trimmed.toUpperCase();
  return {
    OR: [{ id: trimmed }, { ticketKey: upper }],
  };
}

export async function getIssueKindById(
  issueId: string
): Promise<IssueKind | null> {
  const row = await prisma.issue.findFirst({
    where: buildIssueIdentifierWhere(issueId),
    select: { kind: true },
  });
  return row?.kind ?? null;
}

export async function getIssueById(
  issueId: string,
  viewer: IssueViewer
): Promise<IssueDetailResult | null> {
  const viewerDepartmentId = await resolveViewerDepartmentId(viewer);

  const row = await prisma.issue.findFirst({
    where: {
      AND: [
        buildIssueIdentifierWhere(issueId),
        { kind: IssueKind.TICKET },
        ...(viewer.role === Role.EMPLOYEE
          ? [
              {
                OR: [
                  { reportedById: viewer.id },
                  { assignedToId: viewer.id },
                  ...(viewerDepartmentId
                    ? [{ departmentId: viewerDepartmentId }]
                    : []),
                ],
              },
            ]
          : []),
      ],
    },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      description: true,
      issueType: true,
      priority: true,
      status: true,
      notes: true,
      resolutionDetails: true,
      departmentId: true,
      resolvedAt: true,
      closedAt: true,
      createdAt: true,
      updatedAt: true,
      department: { select: { id: true, name: true } },
      customer: { select: { id: true, customerCode: true, name: true } },
      branch: { select: { id: true, branchCode: true, name: true, city: true } },
      project: { select: { id: true, name: true } },
      task: { select: { id: true, title: true } },
      reportedBy: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
          department: true,
        },
      },
      assignedTo: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
          department: true,
        },
      },
      issueNotes: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: {
            select: { id: true, name: true, email: true, image: true, role: true },
          },
        },
      },
      history: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          field: true,
          action: true,
          oldValue: true,
          newValue: true,
          createdAt: true,
          actor: {
            select: { id: true, name: true, email: true },
          },
        },
      },
    },
  });

  if (!row) return null;

  const isAdmin = viewer.role === Role.ADMIN;
  const isReporter = row.reportedBy.id === viewer.id;
  const isAssignee = row.assignedTo?.id === viewer.id;
  const isDepartmentMember = Boolean(
    viewerDepartmentId && row.departmentId && viewerDepartmentId === row.departmentId
  );
  const canManageTicket = isAdmin || isDepartmentMember;

  const [attachments, departmentMembers] = await Promise.all([
    getAttachmentsForTarget("issue", row.id),
    canManageTicket && row.departmentId
      ? prisma.user.findMany({
          where: {
            role: Role.EMPLOYEE,
            isActive: true,
            deletedAt: null,
            departmentId: row.departmentId,
          },
          orderBy: [{ name: "asc" }, { email: "asc" }],
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
            department: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return {
    issue: {
      id: row.id,
      ticketKey: row.ticketKey ?? row.id.slice(0, 8).toUpperCase(),
      title: row.title,
      description: row.description,
      issueType: row.issueType,
      priority: row.priority,
      status: row.status,
      notes: row.notes,
      resolutionDetails: row.resolutionDetails,
      resolvedAt: row.resolvedAt,
      closedAt: row.closedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      department: row.department,
      customer: row.customer,
      branch: row.branch,
      project: row.project,
      task: row.task,
      reportedBy: row.reportedBy,
      assignedTo: row.assignedTo,
    },
    issueNotes: row.issueNotes,
    history: row.history,
    attachments,
    departmentMembers,
    permissions: {
      isAdmin,
      isReporter,
      isAssignee,
      isDepartmentMember,
      canManageTicket,
    },
  };
}

export async function getIssueFormOptions(
  viewer: IssueViewer
): Promise<IssueFormOptions> {
  const [departments, customers, projects, tasks, employees] = await Promise.all([
    prisma.department.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    getCustomerSelectOptions(null, viewer),
    prisma.project.findMany({
      where:
        viewer.role === Role.EMPLOYEE
          ? { members: { some: { userId: viewer.id } } }
          : undefined,
      orderBy: { name: "asc" },
      select: { id: true, name: true, customerId: true, branchId: true },
    }),
    prisma.task.findMany({
      where:
        viewer.role === Role.EMPLOYEE
          ? {
              OR: [
                { assigneeId: viewer.id },
                { project: { members: { some: { userId: viewer.id } } } },
              ],
            }
          : undefined,
      orderBy: { title: "asc" },
      select: { id: true, title: true, projectId: true },
    }),
    viewer.role === Role.ADMIN
      ? prisma.user.findMany({
          where: { role: Role.EMPLOYEE, isActive: true, deletedAt: null },
          orderBy: [{ name: "asc" }, { email: "asc" }],
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
            department: true,
            departmentId: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return { departments, customers, projects, tasks, employees };
}
