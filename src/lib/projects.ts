import "server-only";
import {
  CustomerStatus,
  Prisma,
  ProjectStatus,
  Role,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ProjectStatusFilter = "all" | ProjectStatus;
export type ProjectSortOption =
  | "newest"
  | "oldest"
  | "deadline_asc"
  | "deadline_desc"
  | "name_asc"
  | "name_desc";

export interface ProjectViewer {
  id: string;
  role: Role;
}

export interface ProjectMemberInfo {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  isActive: boolean;
  assignedAt: Date;
}

export interface ProjectCustomerInfo {
  id: string;
  customerCode: string;
  name: string;
  contactPerson: string | null;
  email: string;
  phone: string | null;
  industry: string | null;
  status: CustomerStatus;
}

export interface ProjectBranchInfo {
  id: string;
  branchCode: string;
  name: string;
  city: string | null;
  story: string | null;
  parentBranch: {
    id: string;
    name: string;
  } | null;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  progress: number;
  startDate: Date | null;
  deadline: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
  customer: ProjectCustomerInfo | null;
  branch: ProjectBranchInfo | null;
  createdBy: {
    id: string;
    name: string | null;
    email: string;
  };
  members: ProjectMemberInfo[];
  taskCount: number;
  completedTaskCount: number;
  completionPercentage: number;
}

export interface ProjectListResult {
  projects: ProjectSummary[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

export interface ProjectStatsSummary {
  total: number;
  active: number;
  planning: number;
  completed: number;
  archived: number;
}

export interface ProjectDetailResult {
  project: ProjectSummary & {
    updatedAt: Date;
  };
  taskSummary: {
    total: number;
    todo: number;
    inProgress: number;
    inReview: number;
    done: number;
    overdue: number;
    completionPercentage: number;
  };
  tasks: Array<{
    id: string;
    issueKey: string;
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: Date | null;
    assigneeName: string | null;
  }>;
  activities: Array<{
    id: string;
    category: string;
    action: string;
    actorName: string;
    createdAt: Date;
  }>;
  comments: Array<{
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
}

export interface AssignableEmployeeOption {
  id: string;
  name: string | null;
  email: string;
  employeeId: string | null;
  department: string | null;
  image: string | null;
  isActive: boolean;
}

/**
 * Returns aggregate project counts across statuses for the directory KPI strip.
 */
export async function getProjectStatsSummary(): Promise<ProjectStatsSummary> {
  const [total, active, planning, completed, archived] = await Promise.all([
    prisma.project.count(),
    prisma.project.count({
      where: { status: { in: [ProjectStatus.ACTIVE, ProjectStatus.IN_PROGRESS] } },
    }),
    prisma.project.count({ where: { status: ProjectStatus.PLANNING } }),
    prisma.project.count({ where: { status: ProjectStatus.COMPLETED } }),
    prisma.project.count({ where: { status: ProjectStatus.ARCHIVED } }),
  ]);

  return { total, active, planning, completed, archived };
}

/**
 * Searches, filters, sorts, and paginates projects with role-scoped visibility.
 * Employees only see projects they are assigned to via ProjectMember.
 */
export async function listProjects(query: {
  q?: string;
  status?: ProjectStatusFilter;
  customerId?: string;
  branchId?: string;
  sort?: ProjectSortOption;
  page?: number;
  pageSize?: number;
  viewer: ProjectViewer;
}): Promise<ProjectListResult> {
  const q = query.q?.trim() ?? "";
  const status = query.status ?? "all";
  const customerId = query.customerId?.trim() ?? "";
  const branchId = query.branchId?.trim() ?? "";
  const sort = query.sort ?? "newest";
  const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50);
  const requestedPage = Math.max(query.page ?? 1, 1);

  const where: Prisma.ProjectWhereInput = {
    ...(query.viewer.role === Role.EMPLOYEE
      ? { members: { some: { userId: query.viewer.id } } }
      : {}),
    ...(status !== "all" ? { status } : {}),
    ...(customerId && customerId !== "all" ? { customerId } : {}),
    ...(branchId && branchId !== "all" ? { branchId } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { customer: { name: { contains: q, mode: "insensitive" } } },
            { customer: { customerCode: { contains: q, mode: "insensitive" } } },
            { branch: { name: { contains: q, mode: "insensitive" } } },
            { branch: { branchCode: { contains: q, mode: "insensitive" } } },
            { branch: { city: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.ProjectOrderByWithRelationInput =
    sort === "oldest"
      ? { createdAt: "asc" }
      : sort === "deadline_asc"
        ? { deadline: "asc" }
        : sort === "deadline_desc"
          ? { deadline: "desc" }
          : sort === "name_asc"
            ? { name: "asc" }
            : sort === "name_desc"
              ? { name: "desc" }
              : { createdAt: "desc" };

  const totalCount = await prisma.project.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const rows = await prisma.project.findMany({
    where,
    orderBy,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    include: {
      customer: {
        select: {
          id: true,
          customerCode: true,
          name: true,
          contactPerson: true,
          email: true,
          phone: true,
          industry: true,
          status: true,
        },
      },
      branch: {
        select: {
          id: true,
          branchCode: true,
          name: true,
          city: true,
          story: true,
          parentBranch: {
            select: { id: true, name: true },
          },
        },
      },
      createdBy: {
        select: { id: true, name: true, email: true },
      },
      members: {
        orderBy: { assignedAt: "asc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
              isActive: true,
            },
          },
        },
      },
      tasks: {
        select: { status: true },
      },
    },
  });

  const projects: ProjectSummary[] = rows.map((row) => {
    const taskCount = row.tasks.length;
    const completedTaskCount = row.tasks.filter(
      (t) => t.status === TaskStatus.DONE
    ).length;

    return {
      id: row.id,
      name: row.name,
      description: row.description,
      status: row.status,
      progress: row.progress,
      startDate: row.startDate,
      deadline: row.deadline,
      archivedAt: row.archivedAt,
      createdAt: row.createdAt,
      customer: row.customer,
      branch: row.branch,
      createdBy: row.createdBy,
      members: row.members.map((m) => ({
        id: m.user.id,
        name: m.user.name,
        email: m.user.email,
        image: m.user.image,
        isActive: m.user.isActive,
        assignedAt: m.assignedAt,
      })),
      taskCount,
      completedTaskCount,
      completionPercentage: row.progress,
    };
  });

  return {
    projects,
    totalCount,
    totalPages,
    currentPage,
    pageSize,
  };
}

/**
 * Loads full details for a single project while enforcing ADMIN or assigned-EMPLOYEE access.
 */
export async function getProjectById(
  projectId: string,
  viewer: ProjectViewer
): Promise<ProjectDetailResult | null> {
  const row = await prisma.project.findFirst({
    where: {
      id: projectId,
      ...(viewer.role === Role.EMPLOYEE
        ? { members: { some: { userId: viewer.id } } }
        : {}),
    },
    include: {
      customer: {
        select: {
          id: true,
          customerCode: true,
          name: true,
          contactPerson: true,
          email: true,
          phone: true,
          industry: true,
          status: true,
        },
      },
      branch: {
        select: {
          id: true,
          branchCode: true,
          name: true,
          city: true,
          story: true,
          parentBranch: {
            select: { id: true, name: true },
          },
        },
      },
      createdBy: {
        select: { id: true, name: true, email: true },
      },
      members: {
        orderBy: { assignedAt: "asc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              image: true,
              isActive: true,
            },
          },
        },
      },
      tasks: {
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        include: {
          assignee: {
            select: { name: true, email: true },
          },
        },
      },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          actor: {
            select: { name: true, email: true },
          },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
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
    },
  });

  if (!row) {
    return null;
  }

  const now = Date.now();
  const total = row.tasks.length;
  const todo = row.tasks.filter((t) => t.status === TaskStatus.TODO).length;
  const inProgress = row.tasks.filter(
    (t) => t.status === TaskStatus.IN_PROGRESS
  ).length;
  const inReview = row.tasks.filter(
    (t) => t.status === TaskStatus.IN_REVIEW
  ).length;
  const done = row.tasks.filter((t) => t.status === TaskStatus.DONE).length;
  const overdue = row.tasks.filter(
    (t) => t.status !== TaskStatus.DONE && t.dueDate && t.dueDate.getTime() < now
  ).length;

  const completionPercentage = row.progress;

  return {
    project: {
      id: row.id,
      name: row.name,
      description: row.description,
      status: row.status,
      progress: row.progress,
      startDate: row.startDate,
      deadline: row.deadline,
      archivedAt: row.archivedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      customer: row.customer,
      branch: row.branch,
      createdBy: row.createdBy,
      members: row.members.map((m) => ({
        id: m.user.id,
        name: m.user.name,
        email: m.user.email,
        image: m.user.image,
        isActive: m.user.isActive,
        assignedAt: m.assignedAt,
      })),
      taskCount: total,
      completedTaskCount: done,
      completionPercentage,
    },
    taskSummary: {
      total,
      todo,
      inProgress,
      inReview,
      done,
      overdue,
      completionPercentage,
    },
    tasks: row.tasks.map((t) => ({
      id: t.id,
      issueKey: t.issueKey,
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate,
      assigneeName: t.assignee?.name ?? t.assignee?.email ?? null,
    })),
    activities: row.activities.map((a) => ({
      id: a.id,
      category: a.category,
      action: a.action,
      actorName: a.actor.name ?? a.actor.email,
      createdAt: a.createdAt,
    })),
    comments: row.comments.map((c) => ({
      id: c.id,
      content: c.content,
      createdAt: c.createdAt,
      author: c.author,
    })),
  };
}

/**
 * Lists EMPLOYEE accounts available for project assignment.
 */
export async function getAssignableEmployees(): Promise<
  AssignableEmployeeOption[]
> {
  return prisma.user.findMany({
    where: { role: Role.EMPLOYEE, isActive: true, deletedAt: null },
    orderBy: [{ name: "asc" }, { email: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      employeeId: true,
      department: true,
      image: true,
      isActive: true,
    },
  });
}
