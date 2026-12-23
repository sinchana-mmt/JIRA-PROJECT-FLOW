import "server-only";
import { Role, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  buildAdminReportDataset,
  buildEmployeeReportDataset,
  resolveReportDateRange,
  type AdminReportsData,
  type EmployeeSelfReportData,
  type ReportFilterInput,
} from "@/lib/reports-types";

function buildTaskDateFilter(start: Date, end: Date): Prisma.TaskWhereInput {
  return {
    OR: [
      { createdAt: { gte: start, lte: end } },
      { completedAt: { gte: start, lte: end } },
      { dueDate: { gte: start, lte: end } },
    ],
  };
}

/**
 * Fetches date-range-filtered and optional employee/project-filtered
 * metrics, project performance, employee workload, and chart trends for ADMIN.
 */
export async function getAdminReportsData(
  filters: ReportFilterInput = {},
): Promise<AdminReportsData> {
  const now = new Date();
  const range = resolveReportDateRange(filters, now);
  const employeeId = filters.employeeId?.trim() || null;
  const projectId = filters.projectId?.trim() || null;
  const customerId = filters.customerId?.trim() || null;
  const branchId = filters.branchId?.trim() || null;

  const taskDateFilter = buildTaskDateFilter(range.start, range.end);

  const taskWhere: Prisma.TaskWhereInput = {
    AND: [
      taskDateFilter,
      ...(projectId ? [{ projectId }] : []),
      ...(customerId ? [{ project: { customerId } }] : []),
      ...(branchId
        ? [{ OR: [{ branchId }, { project: { branchId } }] }]
        : []),
      ...(employeeId ? [{ assigneeId: employeeId }] : []),
    ],
  };

  const projectWhere: Prisma.ProjectWhereInput = {
    AND: [
      ...(projectId ? [{ id: projectId }] : []),
      ...(customerId ? [{ customerId }] : []),
      ...(branchId ? [{ branchId }] : []),
      ...(employeeId
        ? [
            {
              OR: [
                { members: { some: { userId: employeeId } } },
                { tasks: { some: { assigneeId: employeeId } } },
              ],
            },
          ]
        : []),
      {
        OR: [
          { createdAt: { gte: range.start, lte: range.end } },
          { deadline: { gte: range.start, lte: range.end } },
          { tasks: { some: taskDateFilter } },
        ],
      },
    ],
  };

  const employeeWhere: Prisma.UserWhereInput = {
    role: Role.EMPLOYEE,
    deletedAt: null,
    ...(employeeId ? { id: employeeId } : {}),
  };

  const [
    projects,
    tasks,
    employees,
    allEmployees,
    allProjects,
    allCustomers,
    allBranches,
  ] = await Promise.all([
    prisma.project.findMany({
      where: projectWhere,
      select: {
        id: true,
        name: true,
        status: true,
        deadline: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.task.findMany({
      where: taskWhere,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        projectId: true,
        assigneeId: true,
        dueDate: true,
        createdAt: true,
        completedAt: true,
      },
      orderBy: [{ createdAt: "asc" }],
    }),
    prisma.user.findMany({
      where: employeeWhere,
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
      },
      orderBy: [{ name: "asc" }],
    }),
    prisma.user.findMany({
      where: { role: Role.EMPLOYEE, deletedAt: null },
      select: { id: true, name: true, email: true },
      orderBy: [{ name: "asc" }],
    }),
    prisma.project.findMany({
      select: { id: true, name: true },
      orderBy: [{ name: "asc" }],
    }),
    prisma.customer.findMany({
      select: { id: true, customerCode: true, name: true },
      orderBy: [{ name: "asc" }],
    }),
    prisma.customerBranch.findMany({
      select: { id: true, branchCode: true, name: true, customerId: true },
      orderBy: [{ name: "asc" }],
    }),
  ]);

  return buildAdminReportDataset({
    range,
    projects,
    tasks,
    employees,
    filterOptions: {
      employees: allEmployees.map((emp) => ({
        id: emp.id,
        label: emp.name ?? emp.email,
      })),
      projects: allProjects.map((proj) => ({
        id: proj.id,
        label: proj.name,
      })),
      customers: allCustomers.map((c) => ({
        id: c.id,
        label: `${c.customerCode} · ${c.name}`,
      })),
      branches: allBranches.map((b) => ({
        id: b.id,
        label: `${b.branchCode} · ${b.name}`,
        customerId: b.customerId,
      })),
    },
    appliedEmployeeId: employeeId,
    appliedProjectId: projectId,
    appliedCustomerId: customerId,
    appliedBranchId: branchId,
    now,
  });
}

/**
 * Fetches workload and task metrics strictly scoped to the logged-in EMPLOYEE.
 */
export async function getEmployeeReportsData(
  employeeId: string,
  employeeName: string,
  filters: Pick<ReportFilterInput, "range" | "from" | "to"> = {},
): Promise<EmployeeSelfReportData> {
  const now = new Date();
  const range = resolveReportDateRange(filters, now);
  const taskDateFilter = buildTaskDateFilter(range.start, range.end);

  const [assignedProjectsCount, tasks] = await Promise.all([
    prisma.projectMember.count({
      where: {
        userId: employeeId,
        project: {
          OR: [
            { createdAt: { gte: range.start, lte: range.end } },
            { deadline: { gte: range.start, lte: range.end } },
            { tasks: { some: { assigneeId: employeeId, ...taskDateFilter } } },
          ],
        },
      },
    }),
    prisma.task.findMany({
      where: {
        AND: [{ assigneeId: employeeId }, taskDateFilter],
      },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        projectId: true,
        assigneeId: true,
        dueDate: true,
        createdAt: true,
        completedAt: true,
      },
      orderBy: [{ createdAt: "asc" }],
    }),
  ]);

  return buildEmployeeReportDataset({
    employeeName,
    assignedProjectsCount,
    range,
    tasks,
    now,
  });
}
