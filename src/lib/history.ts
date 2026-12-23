import "server-only";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface HistoryViewer {
  id: string;
  role: Role;
}

export interface HistoryEntryItem {
  id: string;
  category: string;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  description: string | null;
  createdAt: Date;
  actor: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
    role: Role;
  };
  customer: {
    id: string;
    customerCode: string;
    name: string;
  } | null;
  branch: {
    id: string;
    branchCode: string;
    name: string;
  } | null;
  project: {
    id: string;
    name: string;
  } | null;
  task: {
    id: string;
    issueKey: string;
    title: string;
  } | null;
  issue: {
    id: string;
    ticketKey: string | null;
    title: string;
  } | null;
}

export async function listActivityHistory(query: {
  viewer: HistoryViewer;
  q?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  entries: HistoryEntryItem[];
  categories: string[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
}> {
  const q = query.q?.trim() ?? "";
  const customerId = query.customerId?.trim() || "all";
  const branchId = query.branchId?.trim() || "all";
  const projectId = query.projectId?.trim() || "all";
  const category = query.category?.trim() || "all";
  const pageSize = Math.min(Math.max(query.pageSize ?? 20, 1), 50);
  const requestedPage = Math.max(query.page ?? 1, 1);

  const scopeWhere: Prisma.ActivityWhereInput =
    query.viewer.role === Role.EMPLOYEE
      ? {
          OR: [
            { actorId: query.viewer.id },
            { project: { members: { some: { userId: query.viewer.id } } } },
            { task: { assigneeId: query.viewer.id } },
            { issue: { reportedById: query.viewer.id } },
            { issue: { assignedToId: query.viewer.id } },
          ],
        }
      : {};

  const andClauses: Prisma.ActivityWhereInput[] = [scopeWhere];

  if (customerId !== "all") {
    andClauses.push({
      OR: [{ customerId }, { project: { customerId } }],
    });
  }
  if (branchId !== "all") {
    andClauses.push({
      OR: [{ branchId }, { project: { branchId } }, { task: { branchId } }],
    });
  }
  if (projectId !== "all") {
    andClauses.push({ projectId });
  }
  if (category !== "all") {
    andClauses.push({ category });
  }
  if (q) {
    andClauses.push({
      OR: [
        { category: { contains: q, mode: "insensitive" } },
        { action: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { actor: { name: { contains: q, mode: "insensitive" } } },
        { customer: { name: { contains: q, mode: "insensitive" } } },
        { branch: { name: { contains: q, mode: "insensitive" } } },
        { project: { name: { contains: q, mode: "insensitive" } } },
        { task: { issueKey: { contains: q, mode: "insensitive" } } },
        { issue: { ticketKey: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.ActivityWhereInput = { AND: andClauses };

  const [totalCount, categoryRows] = await Promise.all([
    prisma.activity.count({ where }),
    prisma.activity.findMany({
      where: scopeWhere,
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const rows = await prisma.activity.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      category: true,
      action: true,
      oldValue: true,
      newValue: true,
      description: true,
      createdAt: true,
      actor: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          role: true,
        },
      },
      customer: {
        select: { id: true, customerCode: true, name: true },
      },
      branch: {
        select: { id: true, branchCode: true, name: true },
      },
      project: {
        select: {
          id: true,
          name: true,
          customer: {
            select: { id: true, customerCode: true, name: true },
          },
          branch: {
            select: { id: true, branchCode: true, name: true },
          },
        },
      },
      task: {
        select: { id: true, issueKey: true, title: true },
      },
      issue: {
        select: { id: true, ticketKey: true, title: true },
      },
    },
  });

  return {
    entries: rows.map((r) => ({
      id: r.id,
      category: r.category,
      action: r.action,
      oldValue: r.oldValue,
      newValue: r.newValue,
      description: r.description,
      createdAt: r.createdAt,
      actor: r.actor,
      customer: r.customer ?? r.project?.customer ?? null,
      branch: r.branch ?? r.project?.branch ?? null,
      project: r.project ? { id: r.project.id, name: r.project.name } : null,
      task: r.task,
      issue: r.issue,
    })),
    categories: categoryRows.map((c) => c.category),
    totalCount,
    totalPages,
    currentPage,
  };
}
