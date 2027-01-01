import "server-only";
import {
  IssueKind,
  IssuePriority,
  IssueStatus,
  ProjectStatus,
  Role,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getIssueFlowStats } from "@/lib/issueflow";

export interface DashboardMetrics {
  totalEmployees: number;
  activeEmployees: number;
  totalProjects: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  hasProjectModel: boolean;
  hasTaskModel: boolean;
}

export interface ProjectProgressItem {
  id: string;
  name: string;
  completion: number;
}

export type TaskStatusLabel = "To Do" | "In Progress" | "In Review" | "Done";

export interface TaskStatusItem {
  key: TaskStatus;
  status: TaskStatusLabel;
  count: number;
  color: string;
}

export interface IssueFlowDashboardStats {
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
}

export interface EmployeeWorkloadItem {
  id: string;
  name: string;
  assigned: number;
  completed: number;
}

export type ActivityCategory = string;

export interface ActivityItem {
  id: string;
  userName: string;
  category: ActivityCategory;
  action: string;
  relatedTarget?: string;
  occurredAt: string;
}

export interface UpcomingDeadlineItem {
  id: string;
  taskName: string;
  projectName: string;
  assignedEmployee: string;
  dueDate: string;
  priority: "Low" | "Medium" | "High" | "Urgent";
  status: TaskStatusLabel;
  isOverdue: boolean;
}

export interface AdminDashboardProjectItem {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  progress: number;
  deadline: string | null;
  membersCount: number;
  taskCount: number;
}

export interface AdminDepartmentTicketStat {
  departmentId: string | null;
  departmentName: string;
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
}

export interface AdminTicketStats {
  total: number;
  open: number;
  inProgress: number;
  critical: number;
  resolved: number;
  byDepartment: AdminDepartmentTicketStat[];
}

export interface AdminDashboardData {
  metrics: DashboardMetrics;
  ticketStats: AdminTicketStats;
  issueFlowStats: IssueFlowDashboardStats;
  dashboardProjects: AdminDashboardProjectItem[];
  projectProgress: ProjectProgressItem[];
  taskStatus: TaskStatusItem[];
  employeeWorkload: EmployeeWorkloadItem[];
  recentActivities: ActivityItem[];
  upcomingDeadlines: UpcomingDeadlineItem[];
  unreadNotifications: number;
}

const PRIORITY_LABEL: Record<TaskPriority, UpcomingDeadlineItem["priority"]> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

const STATUS_LABEL: Record<TaskStatus, TaskStatusLabel> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  DONE: "Done",
};

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/**
 * Loads live PostgreSQL data for the Admin Dashboard across Users, Projects,
 * Tasks, and Activity logs.
 */
export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const now = new Date();

  const [
    totalEmployees,
    activeEmployees,
    totalProjects,
    totalTasks,
    todoCount,
    inProgressCount,
    inReviewCount,
    completedTasks,
    overdueTasks,
    projects,
    employeesWithTasks,
    activities,
    deadlineTasks,
    allTickets,
    issueFlowStats,
  ] = await Promise.all([
    prisma.user.count({ where: { role: Role.EMPLOYEE, deletedAt: null } }),
    prisma.user.count({ where: { role: Role.EMPLOYEE, isActive: true, deletedAt: null } }),
    prisma.project.count(),
    prisma.task.count(),
    prisma.task.count({ where: { status: TaskStatus.TODO } }),
    prisma.task.count({ where: { status: TaskStatus.IN_PROGRESS } }),
    prisma.task.count({ where: { status: TaskStatus.IN_REVIEW } }),
    prisma.task.count({ where: { status: TaskStatus.DONE } }),
    prisma.task.count({
      where: {
        status: { not: TaskStatus.DONE },
        dueDate: { lt: now },
      },
    }),
    prisma.project.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        progress: true,
        deadline: true,
        _count: {
          select: {
            members: true,
            tasks: true,
          },
        },
      },
    }),
    prisma.user.findMany({
      where: { role: Role.EMPLOYEE, isActive: true, deletedAt: null },
      orderBy: { name: "asc" },
      take: 8,
      select: {
        id: true,
        name: true,
        email: true,
        assignedTasks: { select: { status: true } },
      },
    }),
    prisma.activity.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        actor: { select: { name: true, email: true } },
        project: { select: { name: true } },
        task: { select: { title: true } },
      },
    }),
    prisma.task.findMany({
      where: {
        status: { not: TaskStatus.DONE },
        dueDate: { not: null },
      },
      orderBy: { dueDate: "asc" },
      take: 8,
      include: {
        project: { select: { name: true } },
        assignee: { select: { name: true, email: true } },
      },
    }),
    prisma.issue.findMany({
      where: { kind: IssueKind.TICKET },
      select: {
        id: true,
        status: true,
        priority: true,
        departmentId: true,
        department: { select: { id: true, name: true } },
      },
    }),
    getIssueFlowStats({}),
  ]);

  const pendingTasks = todoCount + inProgressCount + inReviewCount;

  const dashboardProjects: AdminDashboardProjectItem[] = projects.map((project) => ({
    id: project.id,
    name: project.name,
    description: project.description,
    status: project.status,
    progress: project.progress,
    deadline: project.deadline ? formatShortDate(project.deadline) : null,
    membersCount: project._count.members,
    taskCount: project._count.tasks,
  }));

  const projectProgress: ProjectProgressItem[] = projects
    .filter((p) => p.status !== ProjectStatus.ARCHIVED)
    .slice(0, 6)
    .map((project) => ({
      id: project.id,
      name:
        project.name.length > 18
          ? `${project.name.slice(0, 16)}...`
          : project.name,
      completion: project.progress,
    }));

  const taskStatus: TaskStatusItem[] =
    totalTasks > 0
      ? [
          { key: TaskStatus.TODO, status: "To Do", count: todoCount, color: "#777168" },
          { key: TaskStatus.IN_PROGRESS, status: "In Progress", count: inProgressCount, color: "#211C17" },
          { key: TaskStatus.IN_REVIEW, status: "In Review", count: inReviewCount, color: "#D6AD59" },
          { key: TaskStatus.DONE, status: "Done", count: completedTasks, color: "#758E7B" },
        ]
      : [];

  const employeeWorkload: EmployeeWorkloadItem[] = employeesWithTasks
    .filter((emp) => emp.assignedTasks.length > 0)
    .map((emp) => ({
      id: emp.id,
      name: emp.name ?? emp.email.split("@")[0],
      assigned: emp.assignedTasks.length,
      completed: emp.assignedTasks.filter((t) => t.status === TaskStatus.DONE)
        .length,
    }));

  const recentActivities: ActivityItem[] = activities.map((act) => ({
    id: act.id,
    userName: act.actor.name ?? act.actor.email,
    category: act.category,
    action: act.action,
    relatedTarget: act.task?.title ?? act.project?.name,
    occurredAt: formatDateTime(act.createdAt),
  }));

  const upcomingDeadlines: UpcomingDeadlineItem[] = deadlineTasks.map(
    (task) => ({
      id: task.id,
      taskName: task.title,
      projectName: task.project.name,
      assignedEmployee:
        task.assignee?.name ?? task.assignee?.email ?? "Unassigned",
      dueDate: task.dueDate ? formatShortDate(task.dueDate) : "—",
      priority: PRIORITY_LABEL[task.priority],
      status: STATUS_LABEL[task.status],
      isOverdue: Boolean(task.dueDate && task.dueDate.getTime() < now.getTime()),
    })
  );

  const deptMap = new Map<string, AdminDepartmentTicketStat>();
  let tOpen = 0;
  let tInProgress = 0;
  let tCritical = 0;
  let tResolved = 0;

  for (const ticket of allTickets) {
    const isResolved =
      ticket.status === IssueStatus.RESOLVED ||
      ticket.status === IssueStatus.CLOSED;
    const isInProg = ticket.status === IssueStatus.IN_PROGRESS;
    const isOpen =
      ticket.status === IssueStatus.OPEN ||
      ticket.status === IssueStatus.ASSIGNED ||
      ticket.status === IssueStatus.WAITING_FOR_EMPLOYEE;

    if (isOpen) tOpen += 1;
    if (isInProg) tInProgress += 1;
    if (isResolved) tResolved += 1;
    if (ticket.priority === IssuePriority.CRITICAL && !isResolved) {
      tCritical += 1;
    }

    const key = ticket.departmentId ?? "__unassigned__";
    const entry = deptMap.get(key) ?? {
      departmentId: ticket.departmentId,
      departmentName: ticket.department?.name ?? "Unassigned",
      total: 0,
      open: 0,
      inProgress: 0,
      resolved: 0,
    };
    entry.total += 1;
    if (isOpen) entry.open += 1;
    if (isInProg) entry.inProgress += 1;
    if (isResolved) entry.resolved += 1;
    deptMap.set(key, entry);
  }

  return {
    metrics: {
      totalEmployees,
      activeEmployees,
      totalProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      hasProjectModel: true,
      hasTaskModel: true,
    },
    ticketStats: {
      total: allTickets.length,
      open: tOpen,
      inProgress: tInProgress,
      critical: tCritical,
      resolved: tResolved,
      byDepartment: Array.from(deptMap.values()).sort(
        (a, b) => b.total - a.total
      ),
    },
    issueFlowStats,
    dashboardProjects,
    projectProgress,
    taskStatus,
    employeeWorkload,
    recentActivities,
    upcomingDeadlines,
    unreadNotifications: 0,
  };
}
