import "server-only";
import {
  Prisma,
  ProjectStatus,
  Role,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatIssueKey } from "@/lib/task-utils";

export type TaskStatusFilter = "all" | TaskStatus;
export type TaskPriorityFilter = "all" | TaskPriority;
export type TaskDueFilter =
  | "all"
  | "overdue"
  | "due_today"
  | "due_this_week"
  | "no_due_date";
export type TaskSortOption =
  | "newest"
  | "oldest"
  | "due_asc"
  | "due_desc"
  | "priority_desc"
  | "key_desc";

export interface TaskViewer {
  id: string;
  role: Role;
}

export interface TaskSummaryItem {
  id: string;
  issueKey: string;
  title: string;
  labels: string[];
  status: TaskStatus;
  priority: TaskPriority;
  progress: number;
  startDate: Date | null;
  createdAt: Date;
  dueDate: Date | null;
  subtasksTotal: number;
  subtasksDone: number;
  project: {
    id: string;
    name: string;
    customer: {
      id: string;
      customerCode: string;
      name: string;
    } | null;
  };
  branch: {
    id: string;
    branchCode: string;
    name: string;
    city: string | null;
  } | null;
  assignee: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
}

export interface TaskListResult {
  tasks: TaskSummaryItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

export interface TaskStatsSummary {
  total: number;
  todo: number;
  inProgress: number;
  inReview: number;
  done: number;
  overdue: number;
}

export interface TaskFormProjectOption {
  id: string;
  name: string;
  status: ProjectStatus;
  customerId: string | null;
  customerName: string | null;
  branchId: string | null;
  customerBranches: Array<{
    id: string;
    branchCode: string;
    name: string;
    parentBranchId: string | null;
    city: string | null;
  }>;
  members: Array<{
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  }>;
}

export interface StorySubtaskItem {
  id: string;
  issueKey: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  completedAt: Date | null;
  assignee: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  } | null;
}

export interface TaskDetailResult {
  task: {
    id: string;
    issueKey: string;
    title: string;
    description: string | null;
    labels: string[];
    status: TaskStatus;
    priority: TaskPriority;
    startDate: Date | null;
    dueDate: Date | null;
    progress: number;
    syncProgressWithSubtasks: boolean;
    submittedAt: Date | null;
    reviewedAt: Date | null;
    reviewNote: string | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    parentTask: {
      id: string;
      issueKey: string;
      title: string;
    } | null;
    project: {
      id: string;
      name: string;
      status: ProjectStatus;
      customerId: string | null;
      customerCode: string | null;
      customerName: string | null;
      members: Array<{
        id: string;
        name: string | null;
        email: string;
        image: string | null;
      }>;
    };
    branch: {
      id: string;
      branchCode: string;
      name: string;
      city: string | null;
      story: string | null;
      parentBranch: {
        id: string;
        name: string;
      } | null;
    } | null;
    assignee: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    } | null;
    createdBy: {
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    };
  };
  subtasks: StorySubtaskItem[];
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
  permissions: {
    isAdmin: boolean;
    isProjectMember: boolean;
    isAssignee: boolean;
    canEditStory: boolean;
  };
}

/**
 * Generates the next sequential issue key (PF-001, PF-002, ...) atomically
 * inside a Prisma transaction so concurrent requests cannot collide.
 */
export async function generateNextIssueKey(
  tx: Prisma.TransactionClient
): Promise<string> {
  const maxRows = await tx.$queryRaw<Array<{ maxNum: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("issueKey" FROM 4) AS INTEGER)) AS "maxNum"
    FROM "Task"
    WHERE "issueKey" ~ '^PF-[0-9]+$'
  `;
  const currentMax = Number(maxRows[0]?.maxNum ?? 0);
  const rows = await tx.$queryRaw<Array<{ lastNumber: number }>>`
    INSERT INTO "TaskCounter" ("id", "lastNumber")
    VALUES ('PF', ${currentMax + 1})
    ON CONFLICT ("id")
    DO UPDATE SET "lastNumber" = GREATEST("TaskCounter"."lastNumber", ${currentMax}) + 1
    RETURNING "lastNumber"
  `;

  const nextSeq = rows[0]?.lastNumber ?? currentMax + 1;
  return formatIssueKey(nextSeq);
}

/**
 * Aggregate task status & overdue counts for the `/admin/tasks` KPI strip.
 */
export async function getTaskStatsSummary(): Promise<TaskStatsSummary> {
  const now = new Date();
  const [total, todo, inProgress, inReview, done, overdue] = await Promise.all([
    prisma.task.count(),
    prisma.task.count({ where: { status: TaskStatus.TODO } }),
    prisma.task.count({ where: { status: TaskStatus.IN_PROGRESS } }),
    prisma.task.count({ where: { status: TaskStatus.IN_REVIEW } }),
    prisma.task.count({ where: { status: TaskStatus.DONE } }),
    prisma.task.count({
      where: { status: { not: TaskStatus.DONE }, dueDate: { lt: now } },
    }),
  ]);

  return { total, todo, inProgress, inReview, done, overdue };
}

/**
 * Searches, filters, sorts, and paginates tasks with role-scoped visibility.
 */
export async function listTasks(query: {
  q?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  assigneeId?: string;
  priority?: TaskPriorityFilter;
  status?: TaskStatusFilter;
  dueFilter?: TaskDueFilter;
  sort?: TaskSortOption;
  page?: number;
  pageSize?: number;
  viewer: TaskViewer;
}): Promise<TaskListResult> {
  const q = query.q?.trim() ?? "";
  const customerId = query.customerId?.trim() ?? "";
  const branchId = query.branchId?.trim() ?? "";
  const projectId = query.projectId?.trim() ?? "";
  const assigneeId = query.assigneeId?.trim() ?? "";
  const priority = query.priority ?? "all";
  const status = query.status ?? "all";
  const dueFilter = query.dueFilter ?? "all";
  const sort = query.sort ?? "newest";
  const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50);
  const requestedPage = Math.max(query.page ?? 1, 1);

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0)
  );
  const endOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59)
  );
  const endOfWeek = new Date(startOfToday.getTime() + 7 * 24 * 60 * 60 * 1000);

  const dueCondition: Prisma.TaskWhereInput =
    dueFilter === "overdue"
      ? { status: { not: TaskStatus.DONE }, dueDate: { lt: now } }
      : dueFilter === "due_today"
        ? { dueDate: { gte: startOfToday, lte: endOfToday } }
        : dueFilter === "due_this_week"
          ? { dueDate: { gte: startOfToday, lte: endOfWeek } }
          : dueFilter === "no_due_date"
            ? { dueDate: null }
            : {};

  const where: Prisma.TaskWhereInput = {
    parentTaskId: null,
    ...(query.viewer.role === Role.EMPLOYEE
      ? {
          OR: [
            { assigneeId: query.viewer.id },
            { project: { members: { some: { userId: query.viewer.id } } } },
          ],
        }
      : {}),
    ...(customerId && customerId !== "all"
      ? { project: { customerId } }
      : {}),
    ...(branchId && branchId !== "all"
      ? { OR: [{ branchId }, { project: { branchId } }] }
      : {}),
    ...(projectId && projectId !== "all" ? { projectId } : {}),
    ...(assigneeId === "unassigned"
      ? { assigneeId: null }
      : assigneeId && assigneeId !== "all"
        ? { assigneeId }
        : {}),
    ...(priority !== "all" ? { priority } : {}),
    ...(status !== "all" ? { status } : {}),
    ...dueCondition,
    ...(q
      ? {
          OR: [
            { issueKey: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { project: { name: { contains: q, mode: "insensitive" } } },
            { project: { customer: { name: { contains: q, mode: "insensitive" } } } },
            { branch: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.TaskOrderByWithRelationInput =
    sort === "oldest"
      ? { createdAt: "asc" }
      : sort === "due_asc"
        ? { dueDate: "asc" }
        : sort === "due_desc"
          ? { dueDate: "desc" }
          : sort === "priority_desc"
            ? { priority: "desc" }
            : sort === "key_desc"
              ? { issueKey: "desc" }
              : { createdAt: "desc" };

  const totalCount = await prisma.task.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const rows = await prisma.task.findMany({
    where,
    orderBy,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      issueKey: true,
      title: true,
      labels: true,
      status: true,
      priority: true,
      progress: true,
      startDate: true,
      createdAt: true,
      dueDate: true,
      subtasks: {
        select: { status: true },
      },
      project: {
        select: {
          id: true,
          name: true,
          customer: {
            select: { id: true, customerCode: true, name: true },
          },
          branch: {
            select: { id: true, branchCode: true, name: true, city: true },
          },
        },
      },
      branch: {
        select: { id: true, branchCode: true, name: true, city: true },
      },
      assignee: {
        select: { id: true, name: true, email: true, image: true },
      },
    },
  });

  return {
    tasks: rows.map((row) => ({
      id: row.id,
      issueKey: row.issueKey,
      title: row.title,
      labels: row.labels,
      status: row.status,
      priority: row.priority,
      progress: row.progress,
      startDate: row.startDate,
      createdAt: row.createdAt,
      dueDate: row.dueDate,
      subtasksTotal: row.subtasks.length,
      subtasksDone: row.subtasks.filter((s) => s.status === TaskStatus.DONE).length,
      project: {
        id: row.project.id,
        name: row.project.name,
        customer: row.project.customer,
      },
      branch: row.branch ?? row.project.branch ?? null,
      assignee: row.assignee,
    })),
    totalCount,
    totalPages,
    currentPage,
    pageSize,
  };
}

/**
 * Loads a single task with its project members, comments, task history, and activities.
 */
export async function getTaskById(
  taskId: string,
  viewer: TaskViewer
): Promise<TaskDetailResult | null> {
  const row = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...(viewer.role === Role.EMPLOYEE
        ? {
            OR: [
              { assigneeId: viewer.id },
              { project: { members: { some: { userId: viewer.id } } } },
            ],
          }
        : {}),
    },
    include: {
      project: {
        select: {
          id: true,
          name: true,
          status: true,
          customer: {
            select: { id: true, customerCode: true, name: true },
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
                },
              },
            },
          },
        },
      },
      assignee: {
        select: { id: true, name: true, email: true, image: true },
      },
      createdBy: {
        select: { id: true, name: true, email: true, image: true },
      },
      parentTask: {
        select: { id: true, issueKey: true, title: true },
      },
      branch: {
        select: {
          id: true,
          branchCode: true,
          name: true,
          city: true,
          story: true,
          parentBranch: { select: { id: true, name: true } },
        },
      },
      subtasks: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          issueKey: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          completedAt: true,
          assignee: {
            select: { id: true, name: true, email: true, image: true },
          },
        },
      },
      comments: {
        orderBy: { createdAt: "desc" },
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
      history: {
        orderBy: { createdAt: "asc" },
        include: {
          actor: {
            select: { id: true, name: true, email: true },
          },
        },
      },
      activities: {
        orderBy: { createdAt: "asc" },
        take: 100,
        include: {
          actor: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!row) {
    return null;
  }

  const isAdmin = viewer.role === Role.ADMIN;
  const isProjectMember = row.project.members.some((m) => m.user.id === viewer.id);
  const isAssignee = row.assignee?.id === viewer.id;

  return {
    task: {
      id: row.id,
      issueKey: row.issueKey,
      title: row.title,
      description: row.description,
      labels: row.labels,
      status: row.status,
      priority: row.priority,
      startDate: row.startDate,
      dueDate: row.dueDate,
      progress: row.progress,
      syncProgressWithSubtasks: row.syncProgressWithSubtasks,
      submittedAt: row.submittedAt,
      reviewedAt: row.reviewedAt,
      reviewNote: row.reviewNote,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      parentTask: row.parentTask,
      project: {
        id: row.project.id,
        name: row.project.name,
        status: row.project.status,
        customerId: row.project.customer?.id ?? null,
        customerCode: row.project.customer?.customerCode ?? null,
        customerName: row.project.customer?.name ?? null,
        members: row.project.members.map((m) => m.user),
      },
      branch: row.branch,
      assignee: row.assignee,
      createdBy: row.createdBy,
    },
    subtasks: row.subtasks,
    comments: row.comments,
    history: row.history,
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
    permissions: {
      isAdmin,
      isProjectMember,
      isAssignee,
      canEditStory: isAdmin || isProjectMember,
    },
  };
}

/**
 * Loads projects alongside their assigned employees so TaskForm restricts
 * assignee selection strictly to members of the chosen project.
 */
export async function getTaskFormOptions(): Promise<{
  projects: TaskFormProjectOption[];
  employees: Array<{ id: string; name: string | null; email: string }>;
}> {
  const [projects, employees] = await Promise.all([
    prisma.project.findMany({
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        status: true,
        customerId: true,
        branchId: true,
        customer: {
          select: {
            name: true,
            branches: {
              orderBy: [{ parentBranchId: "asc" }, { name: "asc" }],
              select: {
                id: true,
                branchCode: true,
                name: true,
                parentBranchId: true,
                city: true,
              },
            },
          },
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
              },
            },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: Role.EMPLOYEE, deletedAt: null },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: { id: true, name: true, email: true },
    }),
  ]);

  return {
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      customerId: p.customerId,
      customerName: p.customer?.name ?? null,
      branchId: p.branchId,
      customerBranches: p.customer?.branches ?? [],
      members: p.members.map((m) => m.user),
    })),
    employees,
  };
}
