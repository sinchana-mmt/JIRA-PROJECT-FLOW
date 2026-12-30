import "server-only";
import ExcelJS from "exceljs";
import {
  CustomerIssuePriority,
  CustomerIssueStatus,
  CustomerStatus,
  NotificationPriority,
  NotificationType,
  Prisma,
  Role,
  SharePermission,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveAdminIds, notifyUsers } from "@/lib/notifications";
import {
  deriveFallbackIssueKey,
  escapeCsvCell,
  formatCustomerIssueKey,
  formatDateInTimeZone,
  parseCustomerIssueKey,
} from "@/lib/issueflow-utils";
import {
  hashAccessCode,
  hashShareToken,
  newAccessCode,
  newShareToken,
} from "@/lib/issueflow-share";
import { validateAttachmentFile } from "@/lib/file-validation";
import {
  buildSafeStorageKey,
  deletePrivateFile,
  readPrivateFile,
  savePrivateFile,
} from "@/lib/storage";

export interface IssueFlowActor {
  id: string;
  role: Role;
  name: string | null;
  email: string;
}

export interface CustomerIssueListParams {
  q?: string;
  customerId?: string;
  branchId?: string;
  status?: string;
  priority?: string;
  assigneeId?: string;
  archived?: "active" | "archived" | "all";
  page?: number;
  pageSize?: number;
}

export interface CustomerIssueSummary {
  id: string;
  key: string;
  number: number;
  title: string;
  status: CustomerIssueStatus;
  priority: CustomerIssuePriority;
  reportedAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
  dueDate: Date | null;
  archivedAt: Date | null;
  reporterName: string;
  customer: {
    id: string;
    name: string;
    customerCode: string;
    issueKey: string | null;
  };
  branch: {
    id: string;
    branchCode: string;
    name: string;
  } | null;
  assignee: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
  escalatedTo: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  commentsCount: number;
  attachmentsCount: number;
}

export async function getWorkspaceTimeZone(): Promise<string> {
  const row = await prisma.workspaceSettings.findUnique({
    where: { id: "default" },
    select: { timezone: true },
  });
  return row?.timezone?.trim() || "Asia/Kolkata";
}

async function ensureCustomerIssueKeyTx(
  tx: Prisma.TransactionClient,
  customerId: string
): Promise<{ id: string; name: string; customerCode: string; issueKey: string; nextIssueNumber: number }> {
  const customer = await tx.customer.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      name: true,
      customerCode: true,
      issueKey: true,
      nextIssueNumber: true,
      status: true,
      archivedAt: true,
    },
  });
  if (!customer) {
    throw new Error("Customer company not found.");
  }
  if (customer.archivedAt || customer.status === CustomerStatus.INACTIVE) {
    throw new Error("Inactive or archived customers cannot receive new issues.");
  }
  if (customer.issueKey) {
    return {
      id: customer.id,
      name: customer.name,
      customerCode: customer.customerCode,
      issueKey: customer.issueKey,
      nextIssueNumber: customer.nextIssueNumber,
    };
  }

  const base = deriveFallbackIssueKey(customer.customerCode, customer.name);
  let candidate = base;
  let suffix = 1;
  while (
    await tx.customer.findFirst({
      where: { issueKey: candidate, id: { not: customer.id } },
      select: { id: true },
    })
  ) {
    candidate = `${base.slice(0, 8)}${suffix++}`;
  }

  const updated = await tx.customer.update({
    where: { id: customer.id },
    data: { issueKey: candidate },
    select: {
      id: true,
      name: true,
      customerCode: true,
      issueKey: true,
      nextIssueNumber: true,
    },
  });
  return {
    ...updated,
    issueKey: updated.issueKey ?? candidate,
  };
}

function actorDisplayName(actor: IssueFlowActor): string {
  return actor.name?.trim() || actor.email;
}

function toNotificationPriority(p: CustomerIssuePriority): NotificationPriority {
  if (p === "P1") return NotificationPriority.CRITICAL;
  if (p === "P2") return NotificationPriority.HIGH;
  if (p === "P3") return NotificationPriority.MEDIUM;
  return NotificationPriority.LOW;
}

function findMentionedUserIds(
  body: string,
  users: Array<{ id: string; name: string | null }>
): string[] {
  const lower = body.toLowerCase();
  const sorted = users
    .filter((u): u is { id: string; name: string } => Boolean(u.name?.trim()))
    .sort((a, b) => b.name.length - a.name.length);
  const matched = new Set<string>();
  let remaining = lower;
  for (const user of sorted) {
    const token = `@${user.name.trim().toLowerCase()}`;
    if (remaining.includes(token)) {
      matched.add(user.id);
      remaining = remaining.replaceAll(token, " ");
    }
  }
  return Array.from(matched);
}

function buildIssueWhere(params: CustomerIssueListParams): Prisma.CustomerIssueWhereInput {
  const and: Prisma.CustomerIssueWhereInput[] = [];
  const archived = params.archived ?? "active";
  if (archived === "active") {
    and.push({ archivedAt: null });
  } else if (archived === "archived") {
    and.push({ archivedAt: { not: null } });
  }

  if (params.customerId && params.customerId !== "all") {
    and.push({ customerId: params.customerId });
  }
  if (params.branchId && params.branchId !== "all") {
    if (params.branchId === "none") {
      and.push({ branchId: null });
    } else {
      and.push({ branchId: params.branchId });
    }
  }
  if (
    params.status &&
    params.status !== "all" &&
    ["OPEN", "PENDING", "IN_PROGRESS", "CLOSED"].includes(params.status)
  ) {
    and.push({ status: params.status as CustomerIssueStatus });
  }
  if (
    params.priority &&
    params.priority !== "all" &&
    ["P1", "P2", "P3", "P4"].includes(params.priority)
  ) {
    and.push({ priority: params.priority as CustomerIssuePriority });
  }
  if (params.assigneeId && params.assigneeId !== "all") {
    if (params.assigneeId === "unassigned") {
      and.push({ assigneeId: null });
    } else {
      and.push({ assigneeId: params.assigneeId });
    }
  }

  const q = params.q?.trim() ?? "";
  if (q) {
    const parsedKey = parseCustomerIssueKey(q);
    if (parsedKey) {
      if (parsedKey.prefix) {
        and.push({
          number: parsedKey.number,
          customer: {
            OR: [
              { issueKey: { equals: parsedKey.prefix, mode: "insensitive" } },
              { customerCode: { equals: parsedKey.prefix, mode: "insensitive" } },
            ],
          },
        });
      } else {
        and.push({
          OR: [
            { number: parsedKey.number },
            { title: { contains: q, mode: "insensitive" } },
          ],
        });
      }
    } else {
      and.push({
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { reporterName: { contains: q, mode: "insensitive" } },
          { customer: { name: { contains: q, mode: "insensitive" } } },
          { customer: { customerCode: { contains: q, mode: "insensitive" } } },
          { customer: { issueKey: { contains: q, mode: "insensitive" } } },
          { branch: { name: { contains: q, mode: "insensitive" } } },
          { branch: { branchCode: { contains: q, mode: "insensitive" } } },
          { assignee: { name: { contains: q, mode: "insensitive" } } },
        ],
      });
    }
  }

  return and.length > 0 ? { AND: and } : {};
}

export async function listCustomerIssues(params: CustomerIssueListParams) {
  const pageSize = Math.min(Math.max(params.pageSize ?? 20, 1), 100);
  const requestedPage = Math.max(params.page ?? 1, 1);
  const where = buildIssueWhere(params);

  const totalCount = await prisma.customerIssue.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const rows = await prisma.customerIssue.findMany({
    where,
    orderBy: [{ reportedAt: "desc" }, { id: "desc" }],
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    include: {
      customer: {
        select: { id: true, name: true, customerCode: true, issueKey: true },
      },
      branch: { select: { id: true, branchCode: true, name: true } },
      assignee: {
        select: { id: true, name: true, email: true, image: true },
      },
      escalatedTo: { select: { id: true, name: true, email: true } },
      _count: { select: { comments: true, attachments: true } },
    },
  });

  const issues: CustomerIssueSummary[] = rows.map((row) => ({
    id: row.id,
    key: formatCustomerIssueKey(
      row.customer.issueKey,
      row.number,
      row.customer.customerCode
    ),
    number: row.number,
    title: row.title,
    status: row.status,
    priority: row.priority,
    reportedAt: row.reportedAt,
    updatedAt: row.updatedAt,
    closedAt: row.closedAt,
    dueDate: row.dueDate,
    archivedAt: row.archivedAt,
    reporterName: row.reporterName,
    customer: row.customer,
    branch: row.branch,
    assignee: row.assignee,
    escalatedTo: row.escalatedTo,
    commentsCount: row._count.comments,
    attachmentsCount: row._count.attachments,
  }));

  return {
    issues,
    totalCount,
    totalPages,
    currentPage,
  };
}

export async function getIssueFlowStats(params: {
  customerId?: string;
  branchId?: string;
}) {
  const baseWhere: Prisma.CustomerIssueWhereInput = {
    archivedAt: null,
    ...(params.customerId && params.customerId !== "all"
      ? { customerId: params.customerId }
      : {}),
    ...(params.branchId && params.branchId !== "all"
      ? params.branchId === "none"
        ? { branchId: null }
        : { branchId: params.branchId }
      : {}),
  };

  const [total, open, pending, inProgress, closed, p1, p2, p3, p4] =
    await Promise.all([
      prisma.customerIssue.count({ where: baseWhere }),
      prisma.customerIssue.count({
        where: { ...baseWhere, status: CustomerIssueStatus.OPEN },
      }),
      prisma.customerIssue.count({
        where: { ...baseWhere, status: CustomerIssueStatus.PENDING },
      }),
      prisma.customerIssue.count({
        where: { ...baseWhere, status: CustomerIssueStatus.IN_PROGRESS },
      }),
      prisma.customerIssue.count({
        where: { ...baseWhere, status: CustomerIssueStatus.CLOSED },
      }),
      prisma.customerIssue.count({
        where: { ...baseWhere, priority: CustomerIssuePriority.P1, status: { not: "CLOSED" } },
      }),
      prisma.customerIssue.count({
        where: { ...baseWhere, priority: CustomerIssuePriority.P2, status: { not: "CLOSED" } },
      }),
      prisma.customerIssue.count({
        where: { ...baseWhere, priority: CustomerIssuePriority.P3, status: { not: "CLOSED" } },
      }),
      prisma.customerIssue.count({
        where: { ...baseWhere, priority: CustomerIssuePriority.P4, status: { not: "CLOSED" } },
      }),
    ]);

  return {
    total,
    open,
    pending,
    inProgress,
    closed,
    openByPriority: { P1: p1, P2: p2, P3: p3, P4: p4 },
  };
}

export async function getIssueFlowFormOptions() {
  const [customers, employees, timeZone] = await Promise.all([
    prisma.customer.findMany({
      where: { status: CustomerStatus.ACTIVE, archivedAt: null },
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        customerCode: true,
        issueKey: true,
        branches: {
          where: { status: CustomerStatus.ACTIVE, archivedAt: null },
          orderBy: [{ name: "asc" }],
          select: { id: true, branchCode: true, name: true },
        },
      },
    }),
    prisma.user.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: { id: true, name: true, email: true, role: true },
    }),
    getWorkspaceTimeZone(),
  ]);

  return { customers, employees, timeZone };
}

export async function getCustomerIssueById(idOrKey: string) {
  const trimmed = decodeURIComponent(idOrKey).trim();
  const parsedKey = parseCustomerIssueKey(trimmed);

  const row = await prisma.customerIssue.findFirst({
    where: parsedKey?.prefix
      ? {
          OR: [
            { id: trimmed },
            {
              number: parsedKey.number,
              customer: {
                OR: [
                  { issueKey: { equals: parsedKey.prefix, mode: "insensitive" } },
                  { customerCode: { equals: parsedKey.prefix, mode: "insensitive" } },
                ],
              },
            },
          ],
        }
      : { id: trimmed },
    include: {
      customer: {
        select: {
          id: true,
          name: true,
          customerCode: true,
          issueKey: true,
          branches: {
            where: { status: CustomerStatus.ACTIVE, archivedAt: null },
            orderBy: { name: "asc" },
            select: { id: true, branchCode: true, name: true },
          },
        },
      },
      branch: { select: { id: true, branchCode: true, name: true } },
      assignee: { select: { id: true, name: true, email: true, image: true } },
      reporter: { select: { id: true, name: true, email: true, image: true } },
      escalatedTo: { select: { id: true, name: true, email: true, image: true } },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, name: true, email: true } } },
      },
      attachments: {
        orderBy: { createdAt: "asc" },
        include: { uploadedBy: { select: { id: true, name: true, email: true } } },
      },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 100,
      },
      assignments: {
        orderBy: { createdAt: "desc" },
        include: {
          fromUser: { select: { name: true, email: true } },
          toUser: { select: { name: true, email: true } },
        },
      },
      escalations: {
        orderBy: { createdAt: "desc" },
        include: {
          fromUser: { select: { name: true, email: true } },
          toUser: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!row) return null;

  return {
    ...row,
    key: formatCustomerIssueKey(
      row.customer.issueKey,
      row.number,
      row.customer.customerCode
    ),
  };
}

export async function createCustomerIssueRecord(
  actor: IssueFlowActor,
  input: {
    customerId: string;
    branchId: string | null;
    title: string;
    description: string | null;
    status: CustomerIssueStatus;
    priority: CustomerIssuePriority;
    assigneeId: string | null;
    dueDate: Date | null;
    reportedAt: Date | null;
  }
) {
  if (input.reportedAt && input.reportedAt.getTime() > Date.now() + 60_000) {
    throw new Error("Reported date/time cannot be in the future.");
  }

  if (input.branchId) {
    const branch = await prisma.customerBranch.findFirst({
      where: {
        id: input.branchId,
        customerId: input.customerId,
        status: CustomerStatus.ACTIVE,
        archivedAt: null,
      },
      select: { id: true },
    });
    if (!branch) {
      throw new Error("Selected branch does not belong to this active customer.");
    }
  }

  if (input.assigneeId) {
    const assignee = await prisma.user.findFirst({
      where: { id: input.assigneeId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!assignee) {
      throw new Error("Selected assignee is not an active user.");
    }
  }

  const actorName = actorDisplayName(actor);
  const adminIds = await getActiveAdminIds();

  return prisma.$transaction(async (tx) => {
    const customer = await ensureCustomerIssueKeyTx(tx, input.customerId);
    const updatedCustomer = await tx.customer.update({
      where: { id: customer.id },
      data: { nextIssueNumber: { increment: 1 } },
      select: { nextIssueNumber: true },
    });
    const issueNumber = updatedCustomer.nextIssueNumber - 1;
    const key = formatCustomerIssueKey(
      customer.issueKey,
      issueNumber,
      customer.customerCode
    );

    const created = await tx.customerIssue.create({
      data: {
        customerId: customer.id,
        branchId: input.branchId,
        number: issueNumber,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        assigneeId: input.assigneeId,
        reporterId: actor.id,
        reporterName: actorName,
        dueDate: input.dueDate,
        reportedAt: input.reportedAt ?? new Date(),
        closedAt: input.status === "CLOSED" ? new Date() : null,
      },
      select: { id: true, number: true, title: true },
    });

    await tx.customerIssueActivity.create({
      data: {
        customerIssueId: created.id,
        actorId: actor.id,
        actorName,
        action: "ISSUE_CREATED",
        newValue: key,
      },
    });

    if (input.assigneeId) {
      await tx.customerIssueAssignment.create({
        data: {
          customerIssueId: created.id,
          actorId: actor.id,
          actorName,
          fromUserId: null,
          toUserId: input.assigneeId,
        },
      });
    }

    const recipients = new Set(adminIds.filter((id) => id !== actor.id));
    if (input.assigneeId && input.assigneeId !== actor.id) {
      recipients.add(input.assigneeId);
    }

    if (recipients.size > 0) {
      await notifyUsers({
        db: tx,
        recipientIds: Array.from(recipients),
        actorId: actor.id,
        title: `${key}: ${created.title}`,
        message: `${actorName} logged a ${input.priority} customer issue for ${customer.name}.`,
        type: NotificationType.CUSTOMER_ISSUE_CREATED,
        priority: toNotificationPriority(input.priority),
        customerIssueId: created.id,
      });
    }

    return { id: created.id, key };
  });
}

export async function updateCustomerIssueRecord(
  actor: IssueFlowActor,
  input: {
    issueId: string;
    title?: string;
    description?: string | null;
    status?: CustomerIssueStatus;
    priority?: CustomerIssuePriority;
    branchId?: string | null;
    dueDate?: Date | null;
    reportedAt?: Date | null;
    archived?: boolean;
    expectedUpdatedAt?: string;
  }
) {
  const current = await prisma.customerIssue.findUnique({
    where: { id: input.issueId },
    include: {
      customer: { select: { id: true, issueKey: true, customerCode: true } },
    },
  });
  if (!current) {
    throw new Error("Customer issue not found.");
  }
  if (
    input.expectedUpdatedAt &&
    current.updatedAt.toISOString() !== input.expectedUpdatedAt
  ) {
    throw new Error(
      "This issue was updated by someone else. Refresh and try again."
    );
  }
  if (input.archived !== undefined && actor.role !== Role.ADMIN) {
    throw new Error("Only administrators can archive or restore customer issues.");
  }
  if (current.archivedAt && input.archived === undefined) {
    throw new Error("Restore this archived issue before editing it.");
  }

  if (input.branchId) {
    const branch = await prisma.customerBranch.findFirst({
      where: {
        id: input.branchId,
        customerId: current.customerId,
        status: CustomerStatus.ACTIVE,
        archivedAt: null,
      },
      select: { id: true },
    });
    if (!branch) {
      throw new Error("Selected branch is invalid for this customer.");
    }
  }

  if (input.reportedAt && input.reportedAt.getTime() > Date.now() + 60_000) {
    throw new Error("Reported date/time cannot be in the future.");
  }

  const actorName = actorDisplayName(actor);
  const key = formatCustomerIssueKey(
    current.customer.issueKey,
    current.number,
    current.customer.customerCode
  );

  await prisma.$transaction(async (tx) => {
    const data: Prisma.CustomerIssueUpdateInput = {};
    const activities: Array<{
      action: string;
      field?: string;
      oldValue?: string | null;
      newValue?: string | null;
    }> = [];

    if (input.title !== undefined && input.title !== current.title) {
      data.title = input.title;
      activities.push({
        action: "TITLE_CHANGED",
        field: "title",
        oldValue: current.title,
        newValue: input.title,
      });
    }
    if (input.description !== undefined && input.description !== current.description) {
      data.description = input.description;
      activities.push({
        action: "DESCRIPTION_CHANGED",
        field: "description",
      });
    }
    if (input.status !== undefined && input.status !== current.status) {
      data.status = input.status;
      if (input.status === "CLOSED") {
        data.closedAt = new Date();
      } else if (current.status === "CLOSED") {
        data.closedAt = null;
      }
      activities.push({
        action: "STATUS_CHANGED",
        field: "status",
        oldValue: current.status,
        newValue: input.status,
      });
    }
    if (input.priority !== undefined && input.priority !== current.priority) {
      data.priority = input.priority;
      activities.push({
        action: "PRIORITY_CHANGED",
        field: "priority",
        oldValue: current.priority,
        newValue: input.priority,
      });
    }
    if (input.branchId !== undefined && input.branchId !== current.branchId) {
      data.branch = input.branchId
        ? { connect: { id: input.branchId } }
        : { disconnect: true };
      activities.push({
        action: "BRANCH_CHANGED",
        field: "branch",
        oldValue: current.branchId ?? "None",
        newValue: input.branchId ?? "None",
      });
    }
    if (input.dueDate !== undefined) {
      data.dueDate = input.dueDate;
      activities.push({
        action: "DUE_DATE_CHANGED",
        field: "dueDate",
        oldValue: current.dueDate ? current.dueDate.toISOString().slice(0, 10) : "None",
        newValue: input.dueDate ? input.dueDate.toISOString().slice(0, 10) : "None",
      });
    }
    if (input.reportedAt !== undefined && input.reportedAt !== null) {
      data.reportedAt = input.reportedAt;
      activities.push({
        action: "REPORTED_AT_CHANGED",
        field: "reportedAt",
        oldValue: current.reportedAt.toISOString(),
        newValue: input.reportedAt.toISOString(),
      });
    }
    if (input.archived !== undefined) {
      data.archivedAt = input.archived ? new Date() : null;
      activities.push({
        action: input.archived ? "ISSUE_ARCHIVED" : "ISSUE_RESTORED",
      });
    }

    if (Object.keys(data).length > 0) {
      await tx.customerIssue.update({
        where: { id: current.id },
        data,
      });
    }

    for (const act of activities) {
      await tx.customerIssueActivity.create({
        data: {
          customerIssueId: current.id,
          actorId: actor.id,
          actorName,
          action: act.action,
          field: act.field ?? null,
          oldValue: act.oldValue ?? null,
          newValue: act.newValue ?? null,
        },
      });
    }

    const participants = [
      current.assigneeId,
      current.reporterId,
      current.escalatedToId,
    ].filter((id): id is string => Boolean(id) && id !== actor.id);

    if (
      participants.length > 0 &&
      (input.status !== undefined || input.priority !== undefined)
    ) {
      const nextStatus = input.status ?? current.status;
      const type =
        input.status === "CLOSED"
          ? NotificationType.CUSTOMER_ISSUE_CLOSED
          : input.status && current.status === "CLOSED"
            ? NotificationType.CUSTOMER_ISSUE_REOPENED
            : input.status
              ? NotificationType.CUSTOMER_ISSUE_STATUS_CHANGED
              : NotificationType.CUSTOMER_ISSUE_PRIORITY_CHANGED;

      await notifyUsers({
        db: tx,
        recipientIds: participants,
        actorId: actor.id,
        title: `${key} updated`,
        message: `${actorName} updated "${current.title}" (${nextStatus}, ${input.priority ?? current.priority}).`,
        type,
        priority: toNotificationPriority(input.priority ?? current.priority),
        customerIssueId: current.id,
      });
    }
  });
}

export async function assignCustomerIssueRecord(
  actor: IssueFlowActor,
  issueId: string,
  assigneeId: string | null
) {
  const current = await prisma.customerIssue.findUnique({
    where: { id: issueId },
    include: {
      customer: { select: { issueKey: true, customerCode: true } },
      assignee: { select: { name: true, email: true } },
    },
  });
  if (!current) throw new Error("Customer issue not found.");
  if (current.archivedAt) throw new Error("Restore this issue before assigning it.");
  if (current.assigneeId === assigneeId) return;

  let nextName = "Unassigned";
  if (assigneeId) {
    const user = await prisma.user.findFirst({
      where: { id: assigneeId, isActive: true, deletedAt: null },
      select: { name: true, email: true },
    });
    if (!user) throw new Error("Selected assignee is not active.");
    nextName = user.name?.trim() || user.email;
  }

  const prevName =
    current.assignee?.name?.trim() || current.assignee?.email || "Unassigned";
  const actorName = actorDisplayName(actor);
  const key = formatCustomerIssueKey(
    current.customer.issueKey,
    current.number,
    current.customer.customerCode
  );

  await prisma.$transaction(async (tx) => {
    await tx.customerIssue.update({
      where: { id: current.id },
      data: { assigneeId },
    });

    await tx.customerIssueAssignment.create({
      data: {
        customerIssueId: current.id,
        actorId: actor.id,
        actorName,
        fromUserId: current.assigneeId,
        toUserId: assigneeId,
      },
    });

    await tx.customerIssueActivity.create({
      data: {
        customerIssueId: current.id,
        actorId: actor.id,
        actorName,
        action: "ASSIGNEE_CHANGED",
        field: "assignee",
        oldValue: prevName,
        newValue: nextName,
      },
    });

    const recipients = [
      assigneeId,
      current.assigneeId,
      current.reporterId,
    ].filter((id): id is string => Boolean(id) && id !== actor.id);

    if (recipients.length > 0) {
      await notifyUsers({
        db: tx,
        recipientIds: recipients,
        actorId: actor.id,
        title: `${key} ${current.assigneeId ? "reassigned" : "assigned"}`,
        message: `${prevName} -> ${nextName}`,
        type: current.assigneeId
          ? NotificationType.CUSTOMER_ISSUE_REASSIGNED
          : NotificationType.CUSTOMER_ISSUE_ASSIGNED,
        customerIssueId: current.id,
      });
    }
  });
}

export async function escalateCustomerIssueRecord(
  actor: IssueFlowActor,
  issueId: string,
  toUserId: string,
  reason: string
) {
  const current = await prisma.customerIssue.findUnique({
    where: { id: issueId },
    include: {
      customer: { select: { issueKey: true, customerCode: true } },
      escalatedTo: { select: { name: true, email: true } },
    },
  });
  if (!current) throw new Error("Customer issue not found.");
  if (current.archivedAt) throw new Error("Restore this issue before escalating it.");
  if (current.escalatedToId === toUserId) {
    throw new Error("This issue is already escalated to that person.");
  }

  const target = await prisma.user.findFirst({
    where: { id: toUserId, isActive: true, deletedAt: null },
    select: { id: true, name: true, email: true },
  });
  if (!target) throw new Error("Select an active user to escalate to.");

  const actorName = actorDisplayName(actor);
  const targetName = target.name?.trim() || target.email;
  const key = formatCustomerIssueKey(
    current.customer.issueKey,
    current.number,
    current.customer.customerCode
  );

  await prisma.$transaction(async (tx) => {
    await tx.customerIssue.update({
      where: { id: current.id },
      data: { escalatedToId: target.id },
    });

    await tx.customerIssueEscalation.create({
      data: {
        customerIssueId: current.id,
        actorId: actor.id,
        actorName,
        fromUserId: current.escalatedToId,
        toUserId: target.id,
        toName: targetName,
        reason,
      },
    });

    await tx.customerIssueActivity.create({
      data: {
        customerIssueId: current.id,
        actorId: actor.id,
        actorName,
        action: "ESCALATED",
        field: "escalatedTo",
        oldValue:
          current.escalatedTo?.name?.trim() ||
          current.escalatedTo?.email ||
          "Nobody",
        newValue: `${targetName}: ${reason}`,
      },
    });

    const recipients = [
      target.id,
      current.assigneeId,
      current.reporterId,
    ].filter((id): id is string => Boolean(id) && id !== actor.id);

    if (recipients.length > 0) {
      await notifyUsers({
        db: tx,
        recipientIds: recipients,
        actorId: actor.id,
        title: `${key} escalated to ${targetName}`,
        message: reason,
        type: NotificationType.CUSTOMER_ISSUE_ESCALATED,
        priority: NotificationPriority.HIGH,
        customerIssueId: current.id,
      });
    }
  });
}

export async function deleteCustomerIssueRecord(
  actor: IssueFlowActor,
  issueId: string
) {
  if (actor.role !== Role.ADMIN) {
    throw new Error("Only administrators can permanently delete customer issues.");
  }
  const issue = await prisma.customerIssue.findUnique({
    where: { id: issueId },
    include: {
      attachments: { select: { storageKey: true } },
    },
  });
  if (!issue) throw new Error("Customer issue not found.");

  await prisma.customerIssue.delete({
    where: { id: issue.id },
  });

  for (const att of issue.attachments) {
    await deletePrivateFile(att.storageKey).catch(() => undefined);
  }
}

export async function addCustomerIssueCommentRecord(
  actor: IssueFlowActor,
  issueId: string,
  body: string,
  internal: boolean
) {
  const issue = await prisma.customerIssue.findUnique({
    where: { id: issueId },
    include: {
      customer: { select: { issueKey: true, customerCode: true } },
    },
  });
  if (!issue) throw new Error("Customer issue not found.");
  if (issue.archivedAt) throw new Error("Restore this issue before commenting.");

  const activeUsers = await prisma.user.findMany({
    where: { isActive: true, deletedAt: null },
    select: { id: true, name: true },
  });

  const actorName = actorDisplayName(actor);
  const key = formatCustomerIssueKey(
    issue.customer.issueKey,
    issue.number,
    issue.customer.customerCode
  );
  const mentioned = findMentionedUserIds(body, activeUsers);

  await prisma.$transaction(async (tx) => {
    await tx.customerIssueComment.create({
      data: {
        customerIssueId: issue.id,
        authorId: actor.id,
        authorName: actorName,
        body,
        internal,
      },
    });

    await tx.customerIssueActivity.create({
      data: {
        customerIssueId: issue.id,
        actorId: actor.id,
        actorName,
        action: internal ? "INTERNAL_COMMENT_ADDED" : "PUBLIC_COMMENT_ADDED",
      },
    });

    const recipients = new Set<string>(
      [issue.assigneeId, issue.reporterId, issue.escalatedToId, ...mentioned].filter(
        (id): id is string => Boolean(id) && id !== actor.id
      )
    );

    if (recipients.size > 0) {
      await notifyUsers({
        db: tx,
        recipientIds: Array.from(recipients),
        actorId: actor.id,
        title: `${key}: New comment`,
        message: `${actorName}: ${body.slice(0, 120)}`,
        type: NotificationType.CUSTOMER_ISSUE_COMMENT,
        customerIssueId: issue.id,
      });
    }
  });
}

export async function deleteCustomerIssueCommentRecord(
  actor: IssueFlowActor,
  commentId: string
) {
  const comment = await prisma.customerIssueComment.findUnique({
    where: { id: commentId },
    select: { id: true, authorId: true },
  });
  if (!comment) throw new Error("Comment not found.");
  if (actor.role !== Role.ADMIN && comment.authorId !== actor.id) {
    throw new Error("You can only delete your own comments.");
  }
  await prisma.customerIssueComment.delete({ where: { id: comment.id } });
}

export async function saveCustomerIssueAttachmentRecord(
  actor: IssueFlowActor,
  issueId: string,
  file: File,
  shareable: boolean
) {
  const issue = await prisma.customerIssue.findUnique({
    where: { id: issueId },
    select: { id: true, archivedAt: true },
  });
  if (!issue) throw new Error("Customer issue not found.");
  if (issue.archivedAt) throw new Error("Restore this issue before uploading.");

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const validation = validateAttachmentFile({
    filename: file.name,
    buffer,
  });
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const storageKey = buildSafeStorageKey(
    "issue",
    issue.id,
    validation.extension
  );
  await savePrivateFile(storageKey, buffer);

  const actorName = actorDisplayName(actor);
  return prisma.$transaction(async (tx) => {
    const attachment = await tx.customerIssueAttachment.create({
      data: {
        customerIssueId: issue.id,
        fileName: validation.sanitizedFilename,
        storageKey,
        mimeType: validation.canonicalMime,
        sizeBytes: buffer.length,
        uploadedById: actor.id,
        uploadedByName: actorName,
        shareable,
      },
    });

    await tx.customerIssueActivity.create({
      data: {
        customerIssueId: issue.id,
        actorId: actor.id,
        actorName,
        action: "ATTACHMENT_UPLOADED",
        newValue: validation.sanitizedFilename,
      },
    });

    return attachment;
  });
}

export async function readCustomerIssueAttachmentRecord(attachmentId: string) {
  const row = await prisma.customerIssueAttachment.findUnique({
    where: { id: attachmentId },
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      storageKey: true,
      uploadedById: true,
    },
  });
  if (!row) return null;
  const bytes = await readPrivateFile(row.storageKey);
  return { row, bytes };
}

export async function deleteCustomerIssueAttachmentRecord(
  actor: IssueFlowActor,
  attachmentId: string
) {
  const row = await prisma.customerIssueAttachment.findUnique({
    where: { id: attachmentId },
    select: { id: true, uploadedById: true, storageKey: true },
  });
  if (!row) throw new Error("Attachment not found.");
  if (actor.role !== Role.ADMIN && row.uploadedById !== actor.id) {
    throw new Error("You can only delete files you uploaded.");
  }
  await prisma.customerIssueAttachment.delete({ where: { id: row.id } });
  await deletePrivateFile(row.storageKey).catch(() => undefined);
}

export async function listCustomerShareLinks(customerId: string) {
  const nowMs = Date.now();
  const rows = await prisma.shareLink.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: { select: { name: true, email: true } },
      recipients: { orderBy: { email: "asc" }, select: { id: true, email: true } },
    },
  });
  return rows.map((row) => ({
    ...row,
    isExpired: Boolean(row.expiresAt && row.expiresAt.getTime() < nowMs),
  }));
}

export async function createShareLinkRecord(
  actor: IssueFlowActor,
  input: {
    customerId: string;
    permission: SharePermission;
    expiresAt: Date | null;
    recipients: string[];
    requireAccessCode: boolean;
  }
) {
  if (actor.role !== Role.ADMIN) {
    throw new Error("Only administrators can create customer share links.");
  }

  const token = newShareToken();
  const accessCode = input.requireAccessCode ? newAccessCode() : null;
  const uniqueRecipients = Array.from(
    new Set(input.recipients.map((e) => e.trim().toLowerCase()).filter(Boolean))
  );

  const link = await prisma.shareLink.create({
    data: {
      customerId: input.customerId,
      tokenHash: hashShareToken(token),
      permission: input.permission,
      expiresAt: input.expiresAt,
      accessCodeHash: accessCode ? hashAccessCode(accessCode) : null,
      createdById: actor.id,
      recipients:
        uniqueRecipients.length > 0
          ? { create: uniqueRecipients.map((email) => ({ email })) }
          : undefined,
    },
  });

  return {
    id: link.id,
    token,
    accessCode,
    permission: link.permission,
    expiresAt: link.expiresAt,
  };
}

export async function revokeShareLinkRecord(actor: IssueFlowActor, linkId: string) {
  if (actor.role !== Role.ADMIN) {
    throw new Error("Only administrators can revoke share links.");
  }
  await prisma.shareLink.update({
    where: { id: linkId },
    data: { revokedAt: new Date() },
  });
}

export async function updateCustomerIssuePrefix(
  actor: IssueFlowActor,
  customerId: string,
  issueKey: string
) {
  if (actor.role !== Role.ADMIN) {
    throw new Error("Only administrators can update a customer's issue prefix.");
  }
  const existingIssues = await prisma.customerIssue.count({
    where: { customerId },
  });
  if (existingIssues > 0) {
    throw new Error(
      "Cannot change a customer's IssueFlow prefix after issues have been logged."
    );
  }
  const clash = await prisma.customer.findFirst({
    where: { issueKey, id: { not: customerId } },
    select: { name: true },
  });
  if (clash) {
    throw new Error(`Prefix "${issueKey}" is already used by ${clash.name}.`);
  }
  await prisma.customer.update({
    where: { id: customerId },
    data: { issueKey },
  });
}

export async function buildCustomerIssueImportTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Issues");
  sheet.columns = [
    { header: "Sl no", key: "sl", width: 8 },
    { header: "Issue", key: "title", width: 38 },
    { header: "Details", key: "details", width: 42 },
    { header: "Status", key: "status", width: 15 },
    { header: "Priority", key: "priority", width: 12 },
    { header: "Branch", key: "branch", width: 18 },
    { header: "Date and Time", key: "date", width: 22 },
    { header: "Person contacted", key: "contact", width: 22 },
    { header: "Solution", key: "solution", width: 30 },
    { header: "Comments", key: "comments", width: 30 },
    { header: "Frequency", key: "frequency", width: 14 },
  ];
  sheet.getRow(1).font = { bold: true };

  const instructions = wb.addWorksheet("Instructions");
  instructions.addRow(["Field", "Notes"]);
  instructions.addRow(["Issue", "Required. Short summary/title of the customer issue."]);
  instructions.addRow(["Details", "Optional customer-visible description."]);
  instructions.addRow(["Status", "OPEN, PENDING, IN_PROGRESS, or CLOSED (default OPEN)."]);
  instructions.addRow(["Priority", "P1, P2, P3, or P4 (default P3)."]);
  instructions.addRow(["Branch", "Branch code (e.g. BRN-001) or exact branch name."]);
  instructions.addRow(["Person contacted / Solution / Comments / Frequency", "Stored in a staff-only internal comment."]);
  instructions.getRow(1).font = { bold: true };

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

function normalizeStatusCell(raw: string): {
  status: CustomerIssueStatus;
  warning?: string;
} {
  const val = raw.trim().toLowerCase();
  if (!val) return { status: "OPEN" };
  if (val === "open") return { status: "OPEN" };
  if (val === "pending") return { status: "PENDING" };
  if (val === "in progress" || val === "in_progress") return { status: "IN_PROGRESS" };
  if (
    val === "closed" ||
    val === "completed" ||
    val === "compete" ||
    val === "done"
  ) {
    return { status: "CLOSED" };
  }
  return { status: "OPEN", warning: `Unknown status "${raw}", defaulted to OPEN.` };
}

function normalizePriorityCell(raw: string): CustomerIssuePriority {
  const val = raw.trim().toUpperCase();
  if (val === "P1" || val === "CRITICAL") return "P1";
  if (val === "P2" || val === "HIGH") return "P2";
  if (val === "P4" || val === "LOW") return "P4";
  return "P3";
}

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "object") {
    if ("text" in val && typeof val.text === "string") return val.text;
    if ("result" in val && val.result !== undefined) return String(val.result);
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join("");
    }
  }
  return String(val).trim();
}

export async function importCustomerIssuesFromXlsx(params: {
  actor: IssueFlowActor;
  customerId: string;
  buffer: Buffer;
  dryRun: boolean;
}) {
  if (params.actor.role !== Role.ADMIN) {
    throw new Error("Only administrators can import issues from Excel.");
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(params.buffer as unknown as ArrayBuffer);

  const sheet = wb.worksheets[0];
  if (!sheet) {
    throw new Error("No worksheet found in the uploaded Excel file.");
  }

  let headerRowNumber = -1;
  const colIndex: Record<string, number> = {};

  for (let r = 1; r <= Math.min(10, sheet.rowCount); r++) {
    const row = sheet.getRow(r);
    const map: Record<string, number> = {};
    row.eachCell((cell, col) => {
      const text = cellToString(cell.value).toLowerCase();
      if (text) map[text] = col;
    });
    if (map["issue"] || map["title"]) {
      headerRowNumber = r;
      Object.assign(colIndex, map);
      break;
    }
  }

  if (headerRowNumber === -1) {
    throw new Error('Could not find an "Issue" or "Title" header in the first 10 rows.');
  }

  const parsedRows: Array<{
    rowNumber: number;
    title: string;
    description: string | null;
    status: CustomerIssueStatus;
    priority: CustomerIssuePriority;
    branchHint: string;
    reportedAt: Date;
    internalNote: string | null;
    warnings: string[];
  }> = [];

  for (let r = headerRowNumber + 1; r <= sheet.rowCount; r++) {
    if (parsedRows.length >= 1000) break;
    const row = sheet.getRow(r);
    const title = cellToString(
      row.getCell(colIndex["issue"] ?? colIndex["title"]).value
    );
    if (!title) continue;

    const warnings: string[] = [];
    const details = colIndex["details"]
      ? cellToString(row.getCell(colIndex["details"]).value)
      : "";
    const statusRaw = colIndex["status"]
      ? cellToString(row.getCell(colIndex["status"]).value)
      : "";
    const statusResult = normalizeStatusCell(statusRaw);
    if (statusResult.warning) warnings.push(statusResult.warning);

    const priorityRaw = colIndex["priority"]
      ? cellToString(row.getCell(colIndex["priority"]).value)
      : "";
    const priority = normalizePriorityCell(priorityRaw);

    const branchHint =
      (colIndex["branch"] && cellToString(row.getCell(colIndex["branch"]).value)) ||
      (colIndex["site"] && cellToString(row.getCell(colIndex["site"]).value)) ||
      "";

    const dateRaw = colIndex["date and time"]
      ? row.getCell(colIndex["date and time"]).value
      : null;
    let reportedAt = new Date();
    if (dateRaw instanceof Date && !Number.isNaN(dateRaw.getTime())) {
      reportedAt = dateRaw;
    } else if (dateRaw) {
      const parsedDate = new Date(cellToString(dateRaw));
      if (!Number.isNaN(parsedDate.getTime())) {
        reportedAt = parsedDate;
      } else {
        warnings.push("Unreadable date; defaulted to current time.");
      }
    }

    const staffNotes: string[] = [];
    const contact = colIndex["person contacted"]
      ? cellToString(row.getCell(colIndex["person contacted"]).value)
      : "";
    const solution = colIndex["solution"]
      ? cellToString(row.getCell(colIndex["solution"]).value)
      : "";
    const comments = colIndex["comments"]
      ? cellToString(row.getCell(colIndex["comments"]).value)
      : "";
    const frequency = colIndex["frequency"]
      ? cellToString(row.getCell(colIndex["frequency"]).value)
      : "";

    if (contact) staffNotes.push(`Person contacted: ${contact}`);
    if (solution) staffNotes.push(`Solution: ${solution}`);
    if (comments) staffNotes.push(`Comments: ${comments}`);
    if (frequency) staffNotes.push(`Frequency: ${frequency}`);

    parsedRows.push({
      rowNumber: r,
      title: title.slice(0, 200),
      description: details || null,
      status: statusResult.status,
      priority,
      branchHint,
      reportedAt,
      internalNote: staffNotes.length > 0 ? staffNotes.join("\n") : null,
      warnings,
    });
  }

  if (parsedRows.length === 0) {
    throw new Error("No valid issue rows found below the header row.");
  }

  const branches = await prisma.customerBranch.findMany({
    where: {
      customerId: params.customerId,
      status: CustomerStatus.ACTIVE,
      archivedAt: null,
    },
    select: { id: true, branchCode: true, name: true },
  });

  const matchBranch = (hint: string) => {
    const clean = hint.trim().toLowerCase().replace(/[\s-]+/g, "");
    if (!clean) return null;
    return (
      branches.find(
        (b) =>
          b.branchCode.toLowerCase().replace(/[\s-]+/g, "") === clean ||
          b.name.toLowerCase().replace(/[\s-]+/g, "") === clean
      ) ?? null
    );
  };

  if (params.dryRun) {
    const customer = await prisma.customer.findUnique({
      where: { id: params.customerId },
      select: { customerCode: true, issueKey: true, nextIssueNumber: true },
    });
    if (!customer) throw new Error("Customer company not found.");
    const prefix =
      customer.issueKey ??
      deriveFallbackIssueKey(customer.customerCode);
    return {
      dryRun: true,
      count: parsedRows.length,
      preview: parsedRows.slice(0, 25).map((r, idx) => ({
        rowNumber: r.rowNumber,
        projectedKey: formatCustomerIssueKey(
          prefix,
          customer.nextIssueNumber + idx,
          customer.customerCode
        ),
        title: r.title,
        status: r.status,
        priority: r.priority,
        branchMatched: matchBranch(r.branchHint)?.name ?? (r.branchHint ? "(unmatched)" : "—"),
        warnings: r.warnings,
      })),
    };
  }

  const actorName = actorDisplayName(params.actor);
  const importedCount = await prisma.$transaction(async (tx) => {
    const customer = await ensureCustomerIssueKeyTx(tx, params.customerId);
    const updated = await tx.customer.update({
      where: { id: customer.id },
      data: { nextIssueNumber: { increment: parsedRows.length } },
      select: { nextIssueNumber: true },
    });
    const firstNumber = updated.nextIssueNumber - parsedRows.length;

    for (let i = 0; i < parsedRows.length; i++) {
      const item = parsedRows[i];
      const number = firstNumber + i;
      const matchedBranch = matchBranch(item.branchHint);

      const created = await tx.customerIssue.create({
        data: {
          customerId: customer.id,
          branchId: matchedBranch?.id ?? null,
          number,
          title: item.title,
          description: item.description,
          status: item.status,
          priority: item.priority,
          reporterId: params.actor.id,
          reporterName: actorName,
          reportedAt: item.reportedAt,
          closedAt: item.status === "CLOSED" ? new Date() : null,
        },
        select: { id: true },
      });

      if (item.internalNote) {
        await tx.customerIssueComment.create({
          data: {
            customerIssueId: created.id,
            authorId: params.actor.id,
            authorName: actorName,
            body: item.internalNote,
            internal: true,
          },
        });
      }

      await tx.customerIssueActivity.create({
        data: {
          customerIssueId: created.id,
          actorId: params.actor.id,
          actorName,
          action: "IMPORTED_FROM_EXCEL",
        },
      });
    }

    return parsedRows.length;
  });

  return {
    dryRun: false,
    count: importedCount,
    preview: [],
  };
}

export async function exportCustomerIssues(params: {
  filters: CustomerIssueListParams;
  ids?: string[];
  format: "csv" | "json" | "xlsx";
}) {
  const timeZone = await getWorkspaceTimeZone();
  const where: Prisma.CustomerIssueWhereInput =
    params.ids && params.ids.length > 0
      ? { id: { in: params.ids.slice(0, 5000) } }
      : buildIssueWhere(params.filters);

  const rows = await prisma.customerIssue.findMany({
    where,
    orderBy: [{ reportedAt: "desc" }, { id: "desc" }],
    take: 5000,
    include: {
      customer: {
        select: { name: true, customerCode: true, issueKey: true },
      },
      branch: { select: { branchCode: true, name: true } },
      assignee: { select: { name: true, email: true } },
      escalatedTo: { select: { name: true, email: true } },
    },
  });

  const records = rows.map((row) => ({
    key: formatCustomerIssueKey(
      row.customer.issueKey,
      row.number,
      row.customer.customerCode
    ),
    customer: row.customer.name,
    branch: row.branch ? `${row.branch.branchCode} (${row.branch.name})` : "",
    title: row.title,
    status: row.status,
    priority: row.priority,
    assignee: row.assignee?.name ?? row.assignee?.email ?? "Unassigned",
    reporter: row.reporterName,
    escalatedTo: row.escalatedTo?.name ?? row.escalatedTo?.email ?? "",
    reportedAt: formatDateInTimeZone(row.reportedAt, timeZone, true),
    dueDate: row.dueDate ? formatDateInTimeZone(row.dueDate, timeZone) : "",
    closedAt: row.closedAt ? formatDateInTimeZone(row.closedAt, timeZone, true) : "",
  }));

  if (params.format === "json") {
    return {
      contentType: "application/json; charset=utf-8",
      filename: "issueflow-issues.json",
      body: Buffer.from(JSON.stringify({ issues: records }, null, 2), "utf8"),
    };
  }

  if (params.format === "csv") {
    const header = [
      "Key",
      "Customer",
      "Branch",
      "Title",
      "Status",
      "Priority",
      "Assignee",
      "Reporter",
      "Escalated To",
      "Reported",
      "Due Date",
      "Closed",
    ];
    const lines = [
      header.join(","),
      ...records.map((r) =>
        [
          r.key,
          r.customer,
          r.branch,
          r.title,
          r.status,
          r.priority,
          r.assignee,
          r.reporter,
          r.escalatedTo,
          r.reportedAt,
          r.dueDate,
          r.closedAt,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    return {
      contentType: "text/csv; charset=utf-8",
      filename: "issueflow-issues.csv",
      body: Buffer.from(lines.join("\n"), "utf8"),
    };
  }

  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Issues");
  sheet.columns = [
    { header: "Key", key: "key", width: 15 },
    { header: "Customer", key: "customer", width: 28 },
    { header: "Branch", key: "branch", width: 22 },
    { header: "Title", key: "title", width: 40 },
    { header: "Status", key: "status", width: 14 },
    { header: "Priority", key: "priority", width: 10 },
    { header: "Assignee", key: "assignee", width: 22 },
    { header: "Reporter", key: "reporter", width: 22 },
    { header: "Escalated To", key: "escalatedTo", width: 22 },
    { header: "Reported", key: "reportedAt", width: 22 },
    { header: "Due Date", key: "dueDate", width: 15 },
    { header: "Closed", key: "closedAt", width: 22 },
  ];
  sheet.getRow(1).font = { bold: true };
  for (const r of records) {
    sheet.addRow(r);
  }
  const buf = await wb.xlsx.writeBuffer();
  return {
    contentType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    filename: "issueflow-issues.xlsx",
    body: Buffer.from(buf),
  };
}
