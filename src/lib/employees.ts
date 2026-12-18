import "server-only";
import crypto from "node:crypto";
import { Prisma, Role, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculateProjectCompletion } from "@/lib/project-progress";

export type EmployeeStatusFilter = "all" | "active" | "inactive";
export type EmployeeSortOption = "newest" | "oldest" | "name_asc" | "name_desc";

export interface EmployeeListQuery {
  q?: string;
  status?: EmployeeStatusFilter;
  department?: string;
  sort?: EmployeeSortOption;
  page?: number;
  pageSize?: number;
}

export interface EmployeeSummary {
  id: string;
  employeeId: string | null;
  name: string | null;
  email: string;
  image: string | null;
  phone: string | null;
  department: string | null;
  designation: string | null;
  joiningDate: Date | null;
  isActive: boolean;
  mustChangePassword: boolean;
  hasPassword: boolean;
  pendingInvite: boolean;
  invitedAt: Date | null;
  createdAt: Date;
  assignedProjectsCount: number;
  assignedTasksCount: number;
  completedTasksCount: number;
}

export interface EmployeeListResult {
  employees: EmployeeSummary[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

export interface EmployeeStatsSummary {
  total: number;
  active: number;
  inactive: number;
}

export interface EmployeeDetailResult {
  employee: EmployeeSummary & {
    updatedAt: Date;
    latestInviteExpiresAt: Date | null;
    latestInviteAcceptedAt: Date | null;
  };
  workload: {
    assignedProjects: number;
    assignedTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
  };
  assignedProjects: Array<{
    id: string;
    name: string;
    status: string;
    progress: number;
  }>;
  assignedTasks: Array<{
    id: string;
    issueKey: string;
    title: string;
    projectName: string;
    status: string;
    priority: string;
    dueDate: string | null;
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    occurredAt: string;
  }>;
}

const INVITE_TTL_DAYS = 7;

/**
 * Generates a cryptographically random invitation token and its SHA-256 digest.
 * Only the hash is persisted in PostgreSQL.
 */
export function generateInviteToken(): {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
} {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Generates a unique 14-character temporary password using Node CSPRNG.
 * Never uses a shared or static default password.
 */
export function generateTemporaryPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = `${upper}${lower}${digits}${symbols}`;

  const chars: string[] = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];

  for (let i = chars.length; i < 14; i++) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

/**
 * Returns aggregate active/inactive counts across all EMPLOYEE accounts.
 */
export async function getEmployeeStatsSummary(): Promise<EmployeeStatsSummary> {
  const [total, active] = await Promise.all([
    prisma.user.count({ where: { role: Role.EMPLOYEE, deletedAt: null } }),
    prisma.user.count({
      where: { role: Role.EMPLOYEE, isActive: true, deletedAt: null },
    }),
  ]);

  return {
    total,
    active,
    inactive: Math.max(0, total - active),
  };
}

export async function listEmployeeDepartments(): Promise<string[]> {
  const [departments, rows] = await Promise.all([
    prisma.department.findMany({
      where: { isActive: true },
      select: { name: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: {
        role: Role.EMPLOYEE,
        deletedAt: null,
        department: { not: null },
      },
      select: { department: true },
      distinct: ["department"],
      orderBy: { department: "asc" },
    }),
  ]);

  const merged = new Set<string>();
  for (const d of departments) {
    if (d.name.trim()) merged.add(d.name.trim());
  }
  for (const r of rows) {
    if (r.department?.trim()) merged.add(r.department.trim());
  }
  return Array.from(merged).sort((a, b) => a.localeCompare(b));
}

/**
 * Searches, filters, sorts, and paginates EMPLOYEE users from PostgreSQL.
 */
export async function listEmployees(
  query: EmployeeListQuery
): Promise<EmployeeListResult> {
  const q = query.q?.trim() ?? "";
  const status = query.status ?? "all";
  const department = query.department?.trim() ?? "";
  const sort = query.sort ?? "newest";
  const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50);
  const requestedPage = Math.max(query.page ?? 1, 1);

  const where: Prisma.UserWhereInput = {
    role: Role.EMPLOYEE,
    deletedAt: null,
    ...(status === "active"
      ? { isActive: true }
      : status === "inactive"
        ? { isActive: false }
        : {}),
    ...(department ? { department } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { employeeId: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.UserOrderByWithRelationInput =
    sort === "oldest"
      ? { createdAt: "asc" }
      : sort === "name_asc"
        ? { name: "asc" }
        : sort === "name_desc"
          ? { name: "desc" }
          : { createdAt: "desc" };

  const totalCount = await prisma.user.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const rows = await prisma.user.findMany({
    where,
    orderBy,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      employeeId: true,
      name: true,
      email: true,
      image: true,
      phone: true,
      department: true,
      designation: true,
      joiningDate: true,
      isActive: true,
      mustChangePassword: true,
      passwordHash: true,
      invitedAt: true,
      createdAt: true,
      employeeInvites: {
        where: { acceptedAt: null, expiresAt: { gt: new Date() } },
        take: 1,
        select: { id: true },
      },
      _count: {
        select: {
          projectMemberships: true,
        },
      },
      assignedTasks: {
        select: { status: true },
      },
    },
  });

  const employees: EmployeeSummary[] = rows.map((row) => ({
    id: row.id,
    employeeId: row.employeeId,
    name: row.name,
    email: row.email,
    image: row.image,
    phone: row.phone,
    department: row.department,
    designation: row.designation,
    joiningDate: row.joiningDate,
    isActive: row.isActive,
    mustChangePassword: row.mustChangePassword,
    hasPassword: Boolean(row.passwordHash),
    pendingInvite: !row.passwordHash && row.employeeInvites.length > 0,
    invitedAt: row.invitedAt,
    createdAt: row.createdAt,
    assignedProjectsCount: row._count.projectMemberships,
    assignedTasksCount: row.assignedTasks.length,
    completedTasksCount: row.assignedTasks.filter(
      (t) => t.status === TaskStatus.DONE
    ).length,
  }));

  return {
    employees,
    totalCount,
    totalPages,
    currentPage,
    pageSize,
  };
}

/**
 * Loads a single EMPLOYEE profile for `/admin/employees/[id]`.
 * Never exposes ADMIN accounts through the employee management surface.
 */
export async function getEmployeeById(
  id: string
): Promise<EmployeeDetailResult | null> {
  const user = await prisma.user.findFirst({
    where: { id, role: Role.EMPLOYEE, deletedAt: null },
    select: {
      id: true,
      employeeId: true,
      name: true,
      email: true,
      image: true,
      phone: true,
      department: true,
      designation: true,
      joiningDate: true,
      isActive: true,
      mustChangePassword: true,
      passwordHash: true,
      invitedAt: true,
      createdAt: true,
      updatedAt: true,
      employeeInvites: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          expiresAt: true,
          acceptedAt: true,
        },
      },
      projectMemberships: {
        orderBy: { assignedAt: "desc" },
        include: {
          project: {
            select: {
              id: true,
              name: true,
              status: true,
              tasks: { select: { status: true } },
            },
          },
        },
      },
      assignedTasks: {
        orderBy: { createdAt: "desc" },
        include: {
          project: { select: { name: true } },
        },
      },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          action: true,
          createdAt: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  const now = Date.now();
  const latestInvite = user.employeeInvites[0];
  const pendingInvite =
    !user.passwordHash &&
    Boolean(latestInvite && !latestInvite.acceptedAt && latestInvite.expiresAt > new Date());

  const assignedProjects = user.projectMemberships.map((m) => {
    const done = m.project.tasks.filter((t) => t.status === TaskStatus.DONE).length;
    return {
      id: m.project.id,
      name: m.project.name,
      status: m.project.status,
      progress: calculateProjectCompletion(done, m.project.tasks.length),
    };
  });

  const completedTasksCount = user.assignedTasks.filter(
    (t) => t.status === TaskStatus.DONE
  ).length;
  const overdueTasksCount = user.assignedTasks.filter(
    (t) => t.status !== TaskStatus.DONE && t.dueDate && t.dueDate.getTime() < now
  ).length;

  return {
    employee: {
      id: user.id,
      employeeId: user.employeeId,
      name: user.name,
      email: user.email,
      image: user.image,
      phone: user.phone,
      department: user.department,
      designation: user.designation,
      joiningDate: user.joiningDate,
      isActive: user.isActive,
      mustChangePassword: user.mustChangePassword,
      hasPassword: Boolean(user.passwordHash),
      pendingInvite,
      invitedAt: user.invitedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      latestInviteExpiresAt: latestInvite?.expiresAt ?? null,
      latestInviteAcceptedAt: latestInvite?.acceptedAt ?? null,
      assignedProjectsCount: assignedProjects.length,
      assignedTasksCount: user.assignedTasks.length,
      completedTasksCount,
    },
    workload: {
      assignedProjects: assignedProjects.length,
      assignedTasks: user.assignedTasks.length,
      completedTasks: completedTasksCount,
      pendingTasks: user.assignedTasks.length - completedTasksCount,
      overdueTasks: overdueTasksCount,
    },
    assignedProjects,
    assignedTasks: user.assignedTasks.map((t) => ({
      id: t.id,
      issueKey: t.issueKey,
      title: t.title,
      projectName: t.project.name,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
    })),
    recentActivities: user.activities.map((a) => ({
      id: a.id,
      action: a.action,
      occurredAt: new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(a.createdAt),
    })),
  };
}
