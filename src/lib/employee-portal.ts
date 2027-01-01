import "server-only";
import {
  IssueKind,
  IssuePriority,
  IssueStatus,
  IssueType,
  NotificationPriority,
  NotificationType,
  Prisma,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  TodoStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getIssueFlowStats } from "@/lib/issueflow";
import type {
  AttachmentItem,
  SerializedCommentNode,
} from "@/lib/collaboration";
import type { TaskDueFilter, TaskPriorityFilter, TaskStatusFilter } from "@/lib/tasks";

export interface EmployeeDashboardData {
  stats: {
    assignedProjects: number;
    totalAssignedTasks: number;
    completedTasks: number;
    pendingTasks: number;
    inProgressTasks: number;
    overdueTasks: number;
  };
  assignedProjects: Array<{
    id: string;
    name: string;
    status: ProjectStatus;
    deadline: Date | null;
    totalTasks: number;
    completedTasks: number;
    completionPercentage: number;
  }>;
  assignedTasks: Array<{
    id: string;
    title: string;
    projectName: string;
    priority: TaskPriority;
    status: TaskStatus;
    progress: number;
    dueDate: Date | null;
    isOverdue: boolean;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    type: NotificationType;
    priority: NotificationPriority;
    projectId: string | null;
    taskId: string | null;
    dailyFollowupId: string | null;
    issueId: string | null;
    customerIssueId: string | null;
    isRead: boolean;
    createdAt: Date;
  }>;
  personalTodos: Array<{
    id: string;
    title: string;
    priority: TaskPriority;
    status: TodoStatus;
    dueDate: Date | null;
  }>;
  issues: Array<{
    id: string;
    ticketKey: string;
    title: string;
    departmentName: string | null;
    issueType: IssueType;
    priority: IssuePriority;
    status: IssueStatus;
    createdAt: Date;
  }>;
  ticketSummary: {
    submittedTotal: number;
    submittedOpen: number;
    submittedInProgress: number;
    waitingForMyResponse: number;
    submittedResolved: number;
  };
  departmentQueueSummary: {
    departmentName: string;
    total: number;
    assignedToMe: number;
    pending: number;
    critical: number;
  } | null;
  upcomingDeadlines: Array<{
    id: string;
    issueKey: string;
    title: string;
    projectName: string;
    priority: TaskPriority;
    status: TaskStatus;
    dueDate: Date;
    isOverdue: boolean;
  }>;
  recentActivities: Array<{
    id: string;
    actorName: string;
    action: string;
    createdAt: Date;
  }>;
  issueFlowStats: {
    total: number;
    open: number;
    pending: number;
    inProgress: number;
    closed: number;
    openByPriority: {
      P1: number;
      P2: number;
      P3: number;
      P4: number;
    };
  };
}

export interface EmployeeTaskActivityItem {
  id: string;
  category: string;
  action: string;
  description: string | null;
  actorName: string;
  createdAt: Date;
}

export interface EmployeeTaskItem {
  id: string;
  issueKey: string;
  title: string;
  description: string | null;
  labels: string[];
  status: TaskStatus;
  priority: TaskPriority;
  reviewNote: string | null;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
  project: {
    id: string;
    name: string;
  };
  createdBy: {
    name: string | null;
    email: string;
  };
  comments: SerializedCommentNode[];
  attachments: AttachmentItem[];
  activities: EmployeeTaskActivityItem[];
}

export interface EmployeeKanbanTaskItem {
  id: string;
  issueKey: string;
  title: string;
  description: string | null;
  labels: string[];
  status: TaskStatus;
  priority: TaskPriority;
  progress: number;
  dueDate: Date | null;
  createdAt: Date;
  project: {
    id: string;
    name: string;
  };
}

export interface PersonalTodoItem {
  id: string;
  title: string;
  description: string | null;
  notes: string | null;
  priority: TaskPriority;
  status: TodoStatus;
  isCompleted: boolean;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Loads dashboard metrics, authorized projects, tasks, notifications,
 * personal To-Dos, issues, and recent activity scoped strictly to the logged-in employee.
 */
export async function getEmployeeDashboardData(
  userId: string
): Promise<EmployeeDashboardData> {
  const now = new Date();

  const currentEmployee = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      departmentId: true,
      department: true,
      departmentRef: { select: { name: true } },
    },
  });
  const empDepartmentId = currentEmployee?.departmentId ?? null;
  const empDepartmentName =
    currentEmployee?.departmentRef?.name ?? currentEmployee?.department ?? null;

  const [
    assignedProjectsCount,
    totalAssignedTasks,
    completedTasks,
    inProgressTasks,
    todoTasks,
    inReviewTasks,
    overdueTasks,
    memberships,
    assignedTaskRows,
    notificationsRows,
    todoRows,
    submittedIssues,
    deptIssues,
    issueRows,
    deadlineTasks,
    activities,
    issueFlowStats,
  ] = await Promise.all([
    prisma.projectMember.count({ where: { userId } }),
    prisma.task.count({ where: { assigneeId: userId } }),
    prisma.task.count({ where: { assigneeId: userId, status: TaskStatus.DONE } }),
    prisma.task.count({
      where: { assigneeId: userId, status: TaskStatus.IN_PROGRESS },
    }),
    prisma.task.count({ where: { assigneeId: userId, status: TaskStatus.TODO } }),
    prisma.task.count({
      where: { assigneeId: userId, status: TaskStatus.IN_REVIEW },
    }),
    prisma.task.count({
      where: {
        assigneeId: userId,
        status: { not: TaskStatus.DONE },
        dueDate: { lt: now },
      },
    }),
    prisma.projectMember.findMany({
      where: { userId },
      orderBy: { assignedAt: "desc" },
      take: 30,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            status: true,
            progress: true,
            deadline: true,
            tasks: { select: { status: true } },
          },
        },
      },
    }),
    prisma.task.findMany({
      where: { assigneeId: userId },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      take: 8,
      select: {
        id: true,
        title: true,
        priority: true,
        status: true,
        progress: true,
        dueDate: true,
        project: { select: { name: true } },
      },
    }),
    prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
      take: 5,
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        priority: true,
        projectId: true,
        taskId: true,
        dailyFollowupId: true,
        issueId: true,
        customerIssueId: true,
        isRead: true,
        createdAt: true,
      },
    }),
    prisma.personalTodo.findMany({
      where: { userId, isCompleted: false },
      orderBy: [{ priority: "desc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      take: 5,
      select: {
        id: true,
        title: true,
        priority: true,
        status: true,
        dueDate: true,
      },
    }),
    prisma.issue.findMany({
      where: { kind: IssueKind.TICKET, reportedById: userId },
      select: { status: true },
    }),
    empDepartmentId
      ? prisma.issue.findMany({
          where: { kind: IssueKind.TICKET, departmentId: empDepartmentId },
          select: { status: true, priority: true, assignedToId: true },
        })
      : Promise.resolve([]),
    prisma.issue.findMany({
      where: {
        kind: IssueKind.TICKET,
        OR: [
          { reportedById: userId },
          { assignedToId: userId },
          ...(empDepartmentId ? [{ departmentId: empDepartmentId }] : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        ticketKey: true,
        title: true,
        issueType: true,
        priority: true,
        status: true,
        createdAt: true,
        department: { select: { name: true } },
      },
    }),
    prisma.task.findMany({
      where: {
        assigneeId: userId,
        status: { not: TaskStatus.DONE },
        dueDate: { not: null },
      },
      orderBy: { dueDate: "asc" },
      take: 6,
      include: {
        project: { select: { name: true } },
      },
    }),
    prisma.activity.findMany({
      where: {
        OR: [
          { actorId: userId },
          { task: { assigneeId: userId } },
          { project: { members: { some: { userId } } } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        actor: { select: { name: true, email: true } },
      },
    }),
    getIssueFlowStats({}),
  ]);

  const assignedProjects = memberships.map((m) => {
    const done = m.project.tasks.filter((t) => t.status === TaskStatus.DONE).length;
    const total = m.project.tasks.length;
    return {
      id: m.project.id,
      name: m.project.name,
      status: m.project.status,
      deadline: m.project.deadline,
      totalTasks: total,
      completedTasks: done,
      completionPercentage: m.project.progress,
    };
  });

  const assignedTasks = assignedTaskRows.map((t) => ({
    id: t.id,
    title: t.title,
    projectName: t.project.name,
    priority: t.priority,
    status: t.status,
    progress: t.progress,
    dueDate: t.dueDate,
    isOverdue: Boolean(
      t.status !== TaskStatus.DONE && t.dueDate && t.dueDate.getTime() < now.getTime()
    ),
  }));

  const upcomingDeadlines = deadlineTasks.map((t) => ({
    id: t.id,
    issueKey: t.issueKey,
    title: t.title,
    projectName: t.project.name,
    priority: t.priority,
    status: t.status,
    dueDate: t.dueDate!,
    isOverdue: t.dueDate!.getTime() < now.getTime(),
  }));

  const recentActivities = activities.map((a) => ({
    id: a.id,
    actorName: a.actor.name ?? a.actor.email,
    action: a.action,
    createdAt: a.createdAt,
  }));

  const ticketSummary = {
    submittedTotal: submittedIssues.length,
    submittedOpen: submittedIssues.filter(
      (i) => i.status === IssueStatus.OPEN || i.status === IssueStatus.ASSIGNED
    ).length,
    submittedInProgress: submittedIssues.filter(
      (i) => i.status === IssueStatus.IN_PROGRESS
    ).length,
    waitingForMyResponse: submittedIssues.filter(
      (i) => i.status === IssueStatus.WAITING_FOR_EMPLOYEE
    ).length,
    submittedResolved: submittedIssues.filter(
      (i) => i.status === IssueStatus.RESOLVED || i.status === IssueStatus.CLOSED
    ).length,
  };

  const departmentQueueSummary =
    empDepartmentId && empDepartmentName
      ? {
          departmentName: empDepartmentName,
          total: deptIssues.length,
          assignedToMe: deptIssues.filter(
            (i) =>
              i.assignedToId === userId &&
              i.status !== IssueStatus.RESOLVED &&
              i.status !== IssueStatus.CLOSED
          ).length,
          pending: deptIssues.filter(
            (i) =>
              i.status !== IssueStatus.RESOLVED &&
              i.status !== IssueStatus.CLOSED
          ).length,
          critical: deptIssues.filter(
            (i) =>
              i.priority === IssuePriority.CRITICAL &&
              i.status !== IssueStatus.RESOLVED &&
              i.status !== IssueStatus.CLOSED
          ).length,
        }
      : null;

  return {
    stats: {
      assignedProjects: assignedProjectsCount,
      totalAssignedTasks,
      completedTasks,
      pendingTasks: todoTasks + inReviewTasks,
      inProgressTasks,
      overdueTasks,
    },
    assignedProjects,
    issueFlowStats,
    assignedTasks,
    notifications: notificationsRows,
    personalTodos: todoRows,
    issues: issueRows.map((i) => ({
      id: i.id,
      ticketKey: i.ticketKey ?? i.id.slice(0, 8).toUpperCase(),
      title: i.title,
      departmentName: i.department?.name ?? null,
      issueType: i.issueType,
      priority: i.priority,
      status: i.status,
      createdAt: i.createdAt,
    })),
    ticketSummary,
    departmentQueueSummary,
    upcomingDeadlines,
    recentActivities,
  };
}

/**
 * Lists tasks strictly assigned to the logged-in employee, with filtering.
 */
export async function listEmployeeAssignedTasks(query: {
  userId: string;
  q?: string;
  projectId?: string;
  priority?: TaskPriorityFilter;
  status?: TaskStatusFilter;
  dueFilter?: TaskDueFilter;
}): Promise<{
  tasks: EmployeeTaskItem[];
  projects: Array<{ id: string; name: string }>;
}> {
  const q = query.q?.trim() ?? "";
  const projectId = query.projectId?.trim() || "all";
  const priority = query.priority ?? "all";
  const status = query.status ?? "all";
  const dueFilter = query.dueFilter ?? "all";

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
    assigneeId: query.userId,
    ...(projectId !== "all" ? { projectId } : {}),
    ...(priority !== "all" ? { priority } : {}),
    ...(status !== "all" ? { status } : {}),
    ...dueCondition,
    ...(q
      ? {
          OR: [
            { issueKey: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [tasks, memberships] = await Promise.all([
    prisma.task.findMany({
      where,
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        issueKey: true,
        title: true,
        description: true,
        labels: true,
        status: true,
        priority: true,
        reviewNote: true,
        dueDate: true,
        createdAt: true,
        updatedAt: true,
        project: { select: { id: true, name: true } },
        createdBy: { select: { name: true, email: true } },
        comments: {
          where: { parentId: null },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            content: true,
            parentId: true,
            editedAt: true,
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
            replies: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                content: true,
                parentId: true,
                editedAt: true,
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
        activities: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            category: true,
            action: true,
            description: true,
            createdAt: true,
            actor: { select: { name: true, email: true } },
          },
        },
      },
    }),
    prisma.projectMember.findMany({
      where: { userId: query.userId },
      include: { project: { select: { id: true, name: true } } },
    }),
  ]);

  return {
    tasks: tasks.map((t) => ({
      id: t.id,
      issueKey: t.issueKey,
      title: t.title,
      description: t.description,
      labels: t.labels,
      status: t.status,
      priority: t.priority,
      reviewNote: t.reviewNote,
      dueDate: t.dueDate,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      project: t.project,
      createdBy: t.createdBy,
      comments: t.comments.map((c) => ({
        ...c,
        replies: c.replies.map((r) => ({ ...r, replies: [] })),
      })),
      attachments: t.attachments,
      activities: t.activities.map((a) => ({
        id: a.id,
        category: a.category,
        action: a.action,
        description: a.description,
        actorName: a.actor.name ?? a.actor.email,
        createdAt: a.createdAt,
      })),
    })),
    projects: memberships.map((m) => m.project),
  };
}

/**
 * Lists all tasks assigned to the employee for the 4-column Kanban board.
 */
export async function getEmployeeKanbanTasks(
  userId: string
): Promise<EmployeeKanbanTaskItem[]> {
  return prisma.task.findMany({
    where: { assigneeId: userId },
    orderBy: [{ priority: "desc" }, { dueDate: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      issueKey: true,
      title: true,
      description: true,
      labels: true,
      status: true,
      priority: true,
      progress: true,
      dueDate: true,
      createdAt: true,
      project: { select: { id: true, name: true } },
    },
  });
}

/**
 * Lists personal To-Do items belonging strictly to the logged-in employee.
 */
export async function listPersonalTodos(
  userId: string
): Promise<PersonalTodoItem[]> {
  return prisma.personalTodo.findMany({
    where: { userId },
    orderBy: [
      { isCompleted: "asc" },
      { dueDate: "asc" },
      { createdAt: "desc" },
    ],
    select: {
      id: true,
      title: true,
      description: true,
      notes: true,
      priority: true,
      status: true,
      isCompleted: true,
      dueDate: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

/**
 * Loads employee profile summary for `/employee/profile`.
 */
export async function getEmployeeProfileData(userId: string) {
  const [user, projectCount, taskCount, completedCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        employeeId: true,
        name: true,
        email: true,
        phone: true,
        department: true,
        designation: true,
        joiningDate: true,
        image: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
      },
    }),
    prisma.projectMember.count({ where: { userId } }),
    prisma.task.count({ where: { assigneeId: userId } }),
    prisma.task.count({ where: { assigneeId: userId, status: TaskStatus.DONE } }),
  ]);

  return user
    ? {
        user,
        projectCount,
        taskCount,
        completedCount,
      }
    : null;
}
