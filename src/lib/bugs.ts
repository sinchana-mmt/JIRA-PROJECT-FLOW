import "server-only";
import {
  IssueKind,
  IssuePriority,
  IssueStatus,
  Prisma,
  ProjectStatus,
  Role,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { buildIssueIdentifierWhere } from "@/lib/issues";
import {
  getAttachmentsForTarget,
  type AttachmentItem,
} from "@/lib/collaboration";
import {
  getCustomerSelectOptions,
  type CustomerSelectOption,
} from "@/lib/customers";

export type BugPriorityFilter = "all" | IssuePriority;
export type BugStatusFilter =
  | "all"
  | "OPEN"
  | "IN_PROGRESS"
  | "READY_FOR_REVIEW"
  | "CHANGES_REQUESTED"
  | "VERIFIED"
  | "CLOSED";

export interface BugViewer {
  id: string;
  role: Role;
}

export interface BugProjectMemberOption {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  employeeId: string | null;
  department: string | null;
}

export interface BugSummaryItem {
  id: string;
  bugKey: string;
  title: string;
  priority: IssuePriority;
  status: IssueStatus;
  progress: number;
  reviewDecision: string | null;
  createdAt: Date;
  updatedAt: Date;
  customer: { id: string; customerCode: string; name: string } | null;
  branch: { id: string; branchCode: string; name: string; city: string | null } | null;
  project: { id: string; name: string } | null;
  task: { id: string; issueKey: string; title: string } | null;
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
  reviewer: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
  notesCount: number;
  attachmentsCount: number;
}

export interface BugDetailResult {
  bug: {
    id: string;
    bugKey: string;
    title: string;
    description: string;
    priority: IssuePriority;
    status: IssueStatus;
    progress: number;
    reproductionSteps: string | null;
    expectedResult: string | null;
    actualResult: string | null;
    submittedForReviewAt: Date | null;
    reviewedAt: Date | null;
    reviewComment: string | null;
    reviewDecision: string | null;
    resolvedAt: Date | null;
    closedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    customer: { id: string; customerCode: string; name: string } | null;
    branch: { id: string; branchCode: string; name: string; city: string | null } | null;
    project: {
      id: string;
      name: string;
      status: ProjectStatus;
      members: BugProjectMemberOption[];
      tasks: Array<{ id: string; issueKey: string; title: string }>;
    };
    task: { id: string; issueKey: string; title: string } | null;
    reportedBy: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
      role: Role;
    };
    assignedTo: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
      role: Role;
    } | null;
    reviewer: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
      role: Role;
    } | null;
    submittedBy: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    } | null;
    reviewedBy: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    } | null;
  };
  notes: Array<{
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
  activities: Array<{
    id: string;
    category: string;
    action: string;
    actorName: string;
    oldValue: string | null;
    newValue: string | null;
    description: string | null;
    createdAt: Date;
  }>;
  attachments: AttachmentItem[];
  reviewerOptions: BugProjectMemberOption[];
  permissions: {
    isAdmin: boolean;
    isProjectMember: boolean;
    canEdit: boolean;
    isSelfSubmission: boolean;
    canApproveDirectly: boolean;
    canApproveWithOverride: boolean;
  };
}

export interface BugFormProjectOption {
  id: string;
  name: string;
  status: ProjectStatus;
  customerId: string | null;
  branchId: string | null;
  members: BugProjectMemberOption[];
  tasks: Array<{ id: string; issueKey: string; title: string }>;
}

export async function generateNextBugKey(
  tx: Prisma.TransactionClient
): Promise<string> {
  const maxRows = await tx.$queryRaw<Array<{ maxNum: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("ticketKey" FROM 5) AS INTEGER)) AS "maxNum"
    FROM "Issue"
    WHERE "ticketKey" ~ '^BUG-[0-9]+$'
  `;
  const currentMax = Number(maxRows[0]?.maxNum ?? 0);
  const rows = await tx.$queryRaw<Array<{ lastNumber: number }>>`
    INSERT INTO "TaskCounter" ("id", "lastNumber")
    VALUES ('BUG', ${currentMax + 1})
    ON CONFLICT ("id")
    DO UPDATE SET "lastNumber" = GREATEST("TaskCounter"."lastNumber", ${currentMax}) + 1
    RETURNING "lastNumber"
  `;
  const nextSeq = rows[0]?.lastNumber ?? currentMax + 1;
  return `BUG-${String(nextSeq).padStart(3, "0")}`;
}

function buildBugVisibilityWhere(viewer: BugViewer): Prisma.IssueWhereInput {
  if (viewer.role === Role.ADMIN) {
    return { kind: IssueKind.BUG };
  }
  return {
    kind: IssueKind.BUG,
    project: {
      members: { some: { userId: viewer.id } },
    },
  };
}

export async function getBugStatsSummary(viewer: BugViewer) {
  const base = buildBugVisibilityWhere(viewer);

  const [
    total,
    open,
    inProgress,
    readyForReview,
    changesRequested,
    verified,
    closed,
    critical,
  ] = await Promise.all([
    prisma.issue.count({ where: base }),
    prisma.issue.count({ where: { ...base, status: IssueStatus.OPEN } }),
    prisma.issue.count({ where: { ...base, status: IssueStatus.IN_PROGRESS } }),
    prisma.issue.count({
      where: { ...base, status: IssueStatus.READY_FOR_REVIEW },
    }),
    prisma.issue.count({
      where: {
        ...base,
        OR: [
          { status: IssueStatus.CHANGES_REQUESTED },
          {
            status: IssueStatus.IN_PROGRESS,
            reviewDecision: "CHANGES_REQUESTED",
          },
        ],
      },
    }),
    prisma.issue.count({ where: { ...base, status: IssueStatus.VERIFIED } }),
    prisma.issue.count({ where: { ...base, status: IssueStatus.CLOSED } }),
    prisma.issue.count({
      where: {
        ...base,
        priority: IssuePriority.CRITICAL,
        status: { notIn: [IssueStatus.VERIFIED, IssueStatus.CLOSED] },
      },
    }),
  ]);

  return {
    total,
    open,
    inProgress,
    readyForReview,
    changesRequested,
    verified,
    closed,
    critical,
  };
}

export async function listBugs(query: {
  viewer: BugViewer;
  q?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  priority?: BugPriorityFilter;
  status?: BugStatusFilter;
  assignedToId?: string;
  reviewerId?: string;
  page?: number;
  pageSize?: number;
}) {
  const q = query.q?.trim() ?? "";
  const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50);
  const requestedPage = Math.max(query.page ?? 1, 1);

  const statusFilterWhere: Prisma.IssueWhereInput[] = [];
  if (query.status && query.status !== "all") {
    if (query.status === "CHANGES_REQUESTED") {
      statusFilterWhere.push({
        OR: [
          { status: IssueStatus.CHANGES_REQUESTED },
          {
            status: IssueStatus.IN_PROGRESS,
            reviewDecision: "CHANGES_REQUESTED",
          },
        ],
      });
    } else {
      statusFilterWhere.push({ status: query.status });
    }
  }

  const where: Prisma.IssueWhereInput = {
    AND: [
      buildBugVisibilityWhere(query.viewer),
      ...(query.customerId && query.customerId !== "all"
        ? [{ OR: [{ customerId: query.customerId }, { project: { customerId: query.customerId } }] }]
        : []),
      ...(query.branchId && query.branchId !== "all"
        ? [{ OR: [{ branchId: query.branchId }, { project: { branchId: query.branchId } }] }]
        : []),
      ...(query.projectId && query.projectId !== "all"
        ? [{ projectId: query.projectId }]
        : []),
      ...(query.priority && query.priority !== "all"
        ? [{ priority: query.priority }]
        : []),
      ...statusFilterWhere,
      ...(query.assignedToId && query.assignedToId !== "all"
        ? query.assignedToId === "unassigned"
          ? [{ assignedToId: null }]
          : [{ assignedToId: query.assignedToId }]
        : []),
      ...(query.reviewerId && query.reviewerId !== "all"
        ? [{ reviewerId: query.reviewerId }]
        : []),
      ...(q
        ? [
            {
              OR: [
                { ticketKey: { contains: q, mode: "insensitive" as const } },
                { title: { contains: q, mode: "insensitive" as const } },
                { description: { contains: q, mode: "insensitive" as const } },
                {
                  reproductionSteps: {
                    contains: q,
                    mode: "insensitive" as const,
                  },
                },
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
      priority: true,
      status: true,
      progress: true,
      reviewDecision: true,
      createdAt: true,
      updatedAt: true,
      customer: { select: { id: true, customerCode: true, name: true } },
      branch: { select: { id: true, branchCode: true, name: true, city: true } },
      project: { select: { id: true, name: true } },
      task: { select: { id: true, issueKey: true, title: true } },
      reportedBy: {
        select: { id: true, name: true, email: true, image: true },
      },
      assignedTo: {
        select: { id: true, name: true, email: true, image: true },
      },
      reviewer: {
        select: { id: true, name: true, email: true, image: true },
      },
      _count: {
        select: { issueNotes: true, attachments: true },
      },
    },
  });

  return {
    bugs: rows.map((r) => ({
      id: r.id,
      bugKey: r.ticketKey ?? r.id.slice(0, 8).toUpperCase(),
      title: r.title,
      priority: r.priority,
      status: r.status,
      progress: r.progress,
      reviewDecision: r.reviewDecision,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      customer: r.customer,
      branch: r.branch,
      project: r.project,
      task: r.task,
      reportedBy: r.reportedBy,
      assignedTo: r.assignedTo,
      reviewer: r.reviewer,
      notesCount: r._count.issueNotes,
      attachmentsCount: r._count.attachments,
    })) satisfies BugSummaryItem[],
    totalCount,
    totalPages,
    currentPage,
  };
}

export async function getBugById(
  bugId: string,
  viewer: BugViewer
): Promise<BugDetailResult | null> {
  const row = await prisma.issue.findFirst({
    where: {
      AND: [
        buildIssueIdentifierWhere(bugId),
        buildBugVisibilityWhere(viewer),
      ],
    },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      description: true,
      priority: true,
      status: true,
      progress: true,
      reproductionSteps: true,
      expectedResult: true,
      actualResult: true,
      submittedForReviewAt: true,
      reviewedAt: true,
      reviewComment: true,
      reviewDecision: true,
      resolvedAt: true,
      closedAt: true,
      createdAt: true,
      updatedAt: true,
      customer: { select: { id: true, customerCode: true, name: true } },
      branch: { select: { id: true, branchCode: true, name: true, city: true } },
      project: {
        select: {
          id: true,
          name: true,
          status: true,
          members: {
            orderBy: { assignedAt: "asc" },
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                  employeeId: true,
                  department: true,
                },
              },
            },
          },
          tasks: {
            where: { parentTaskId: null },
            orderBy: { createdAt: "desc" },
            select: { id: true, issueKey: true, title: true },
          },
        },
      },
      task: { select: { id: true, issueKey: true, title: true } },
      reportedBy: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
        },
      },
      assignedTo: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
        },
      },
      reviewer: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
        },
      },
      submittedBy: {
        select: { id: true, name: true, email: true, image: true },
      },
      reviewedBy: {
        select: { id: true, name: true, email: true, image: true },
      },
      issueNotes: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          content: true,
          createdAt: true,
          author: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
              role: true,
            },
          },
        },
      },
      activities: {
        orderBy: { createdAt: "asc" },
        take: 120,
        include: {
          actor: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!row || !row.project) {
    return null;
  }

  const [attachments, admins] = await Promise.all([
    getAttachmentsForTarget("issue", row.id),
    prisma.user.findMany({
      where: { role: Role.ADMIN, isActive: true, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        employeeId: true,
        department: true,
      },
    }),
  ]);

  const members = row.project.members.map((m) => m.user);
  const memberIds = new Set(members.map((m) => m.id));
  const reviewerOptions = [
    ...members,
    ...admins.filter((a) => !memberIds.has(a.id)),
  ];

  const isAdmin = viewer.role === Role.ADMIN;
  const isProjectMember = memberIds.has(viewer.id);
  const isSelfSubmission = row.submittedBy?.id === viewer.id;

  return {
    bug: {
      id: row.id,
      bugKey: row.ticketKey ?? row.id.slice(0, 8).toUpperCase(),
      title: row.title,
      description: row.description,
      priority: row.priority,
      status: row.status,
      progress: row.progress,
      reproductionSteps: row.reproductionSteps,
      expectedResult: row.expectedResult,
      actualResult: row.actualResult,
      submittedForReviewAt: row.submittedForReviewAt,
      reviewedAt: row.reviewedAt,
      reviewComment: row.reviewComment,
      reviewDecision: row.reviewDecision,
      resolvedAt: row.resolvedAt,
      closedAt: row.closedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      customer: row.customer,
      branch: row.branch,
      project: {
        id: row.project.id,
        name: row.project.name,
        status: row.project.status,
        members,
        tasks: row.project.tasks,
      },
      task: row.task,
      reportedBy: row.reportedBy,
      assignedTo: row.assignedTo,
      reviewer: row.reviewer,
      submittedBy: row.submittedBy,
      reviewedBy: row.reviewedBy,
    },
    notes: row.issueNotes,
    activities: row.activities.map((a) => ({
      id: a.id,
      category: a.category,
      action: a.action,
      actorName: a.actor.name ?? a.actor.email,
      oldValue: a.oldValue,
      newValue: a.newValue,
      description: a.description,
      createdAt: a.createdAt,
    })),
    attachments,
    reviewerOptions,
    permissions: {
      isAdmin,
      isProjectMember,
      canEdit: isAdmin || isProjectMember,
      isSelfSubmission,
      canApproveDirectly: (isAdmin || isProjectMember) && !isSelfSubmission,
      canApproveWithOverride: isAdmin && isSelfSubmission,
    },
  };
}

export async function getBugFormOptions(viewer: BugViewer): Promise<{
  customers: CustomerSelectOption[];
  projects: BugFormProjectOption[];
}> {
  const [customers, projects] = await Promise.all([
    getCustomerSelectOptions(null, viewer),
    prisma.project.findMany({
      where:
        viewer.role === Role.EMPLOYEE
          ? {
              status: { not: ProjectStatus.ARCHIVED },
              members: { some: { userId: viewer.id } },
            }
          : { status: { not: ProjectStatus.ARCHIVED } },
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        status: true,
        customerId: true,
        branchId: true,
        members: {
          orderBy: { assignedAt: "asc" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
                employeeId: true,
                department: true,
              },
            },
          },
        },
        tasks: {
          where: { parentTaskId: null },
          orderBy: { createdAt: "desc" },
          select: { id: true, issueKey: true, title: true },
        },
      },
    }),
  ]);

  return {
    customers,
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      customerId: p.customerId,
      branchId: p.branchId,
      members: p.members.map((m) => m.user),
      tasks: p.tasks,
    })),
  };
}
