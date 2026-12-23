import "server-only";
import {
  CustomerStatus,
  IssueKind,
  IssuePriority,
  IssueStatus,
  Prisma,
  ProjectStatus,
  Role,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CustomerStatusFilter = "all" | CustomerStatus;
export type CustomerProjectFilter = "all" | "with_projects" | "without_projects";
export type CustomerBranchStatusFilter =
  | "all"
  | "with_active_branches"
  | "with_inactive_branches"
  | "without_branches";
export type CustomerSortOption =
  | "newest"
  | "oldest"
  | "name_asc"
  | "name_desc"
  | "projects_desc";

export interface CustomerBranchFlatOption {
  id: string;
  branchCode: string;
  name: string;
  parentBranchId: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  status: CustomerStatus;
  story: string | null;
}

export interface CustomerBranchPreview {
  id: string;
  branchCode: string;
  name: string;
  city: string | null;
  state: string | null;
  country: string | null;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  status: CustomerStatus;
  projectCount: number;
  isSearchMatch: boolean;
}

export interface CustomerBranchNode {
  id: string;
  branchCode: string;
  customerId: string;
  parentBranchId: string | null;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  status: CustomerStatus;
  archivedAt: Date | null;
  story: string | null;
  createdAt: Date;
  updatedAt: Date;
  projects: Array<{
    id: string;
    name: string;
    status: ProjectStatus;
  }>;
  tasks: Array<{
    id: string;
    issueKey: string;
    title: string;
    status: TaskStatus;
    projectId: string;
  }>;
  issues: Array<{
    id: string;
    ticketKey: string | null;
    kind: IssueKind;
    title: string;
    status: IssueStatus;
    priority: IssuePriority;
  }>;
  subBranches: CustomerBranchNode[];
}

export interface CustomerSummaryItem {
  id: string;
  customerCode: string;
  name: string;
  contactPerson: string | null;
  email: string;
  phone: string | null;
  industry: string | null;
  address: string | null;
  website: string | null;
  notes: string | null;
  status: CustomerStatus;
  archivedAt: Date | null;
  createdAt: Date;
  projectCount: number;
  branchCount: number;
  activeBranchCount: number;
  branches: CustomerBranchPreview[];
}

export interface CustomerListResult {
  customers: CustomerSummaryItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}

export interface CustomerStatsSummary {
  totalCustomers: number;
  activeCustomers: number;
  inactiveCustomers: number;
  totalBranches: number;
  activeBranches: number;
  totalAssociatedProjects: number;
}

export interface CustomerSelectOption {
  id: string;
  customerCode: string;
  name: string;
  contactPerson: string | null;
  email: string;
  status: CustomerStatus;
  branches: CustomerBranchFlatOption[];
}

export interface CustomerDashboardTaskItem {
  id: string;
  issueKey: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  projectId: string;
  projectName: string;
  branchId: string | null;
  branchName: string | null;
  assigneeName: string | null;
}

export interface CustomerDashboardIssueItem {
  id: string;
  ticketKey: string | null;
  kind: IssueKind;
  title: string;
  priority: IssuePriority;
  status: IssueStatus;
  createdAt: Date;
  branchId: string | null;
  branchName: string | null;
  projectId: string | null;
  projectName: string | null;
  reportedByName: string;
}

export interface CustomerActivityItem {
  id: string;
  category: string;
  action: string;
  actorName: string;
  createdAt: Date;
}

export interface CustomerDetailResult {
  customer: Omit<CustomerSummaryItem, "branches" | "activeBranchCount"> & {
    updatedAt: Date;
    activeBranchCount: number;
  };
  stats: {
    totalBranches: number;
    activeBranches: number;
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    totalTasks: number;
    todoTasks: number;
    inProgressTasks: number;
    inReviewTasks: number;
    doneTasks: number;
    totalIssues: number;
    openTickets: number;
    openBugs: number;
  };
  branches: CustomerBranchNode[];
  projects: Array<{
    id: string;
    name: string;
    status: ProjectStatus;
    startDate: Date | null;
    deadline: Date | null;
    taskCount: number;
    completedTaskCount: number;
    branch: {
      id: string;
      branchCode: string;
      name: string;
      city: string | null;
      parentBranch: { id: string; name: string } | null;
    } | null;
    createdBy: {
      id: string;
      name: string | null;
      email: string;
    };
    members: Array<{
      id: string;
      name: string | null;
      email: string;
      image: string | null;
    }>;
  }>;
  tasks: CustomerDashboardTaskItem[];
  issues: CustomerDashboardIssueItem[];
  activities: CustomerActivityItem[];
}

export interface BranchDetailResult {
  branch: Omit<CustomerBranchNode, "projects" | "tasks" | "issues" | "subBranches">;
  customer: {
    id: string;
    customerCode: string;
    name: string;
    status: CustomerStatus;
    email: string;
    phone: string | null;
  };
  parentBranch: {
    id: string;
    branchCode: string;
    name: string;
  } | null;
  subBranches: Array<{
    id: string;
    branchCode: string;
    name: string;
    city: string | null;
    state: string | null;
    country: string | null;
    status: CustomerStatus;
  }>;
  stats: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    totalTasks: number;
    doneTasks: number;
    totalIssues: number;
    openTickets: number;
    openBugs: number;
  };
  projects: Array<{
    id: string;
    name: string;
    status: ProjectStatus;
    startDate: Date | null;
    deadline: Date | null;
    taskCount: number;
    completedTaskCount: number;
    createdByName: string;
  }>;
  tasks: CustomerDashboardTaskItem[];
  issues: CustomerDashboardIssueItem[];
  activities: CustomerActivityItem[];
}

export function formatCustomerCode(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `CUST-${String(safeSeq).padStart(3, "0")}`;
}

export function formatBranchCode(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `BRN-${String(safeSeq).padStart(3, "0")}`;
}

export function formatBranchLocation(branch: {
  city?: string | null;
  state?: string | null;
  country?: string | null;
  address?: string | null;
}): string {
  const parts = [branch.city, branch.state, branch.country]
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p));
  if (parts.length > 0) return parts.join(", ");
  return branch.address?.trim() || "";
}

/**
 * Generates the next unique sequential Customer ID (CUST-001, CUST-002, ...)
 * atomically inside a Prisma transaction so concurrent requests cannot collide.
 */
export async function generateNextCustomerCode(
  tx: Prisma.TransactionClient
): Promise<string> {
  const maxRows = await tx.$queryRaw<Array<{ maxNum: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("customerCode" FROM 6) AS INTEGER)) AS "maxNum"
    FROM "Customer"
    WHERE "customerCode" ~ '^CUST-[0-9]+$'
  `;
  const currentMax = Number(maxRows[0]?.maxNum ?? 0);
  const rows = await tx.$queryRaw<Array<{ lastNumber: number }>>`
    INSERT INTO "TaskCounter" ("id", "lastNumber")
    VALUES ('CUST', ${currentMax + 1})
    ON CONFLICT ("id")
    DO UPDATE SET "lastNumber" = GREATEST("TaskCounter"."lastNumber", ${currentMax}) + 1
    RETURNING "lastNumber"
  `;
  const nextNumber = Number(rows[0]?.lastNumber ?? currentMax + 1);
  return formatCustomerCode(nextNumber);
}

/**
 * Generates the next unique sequential Branch ID (BRN-001, BRN-002, ...)
 * atomically inside a Prisma transaction so concurrent requests cannot collide.
 */
export async function generateNextBranchCode(
  tx: Prisma.TransactionClient
): Promise<string> {
  const maxRows = await tx.$queryRaw<Array<{ maxNum: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("branchCode" FROM 5) AS INTEGER)) AS "maxNum"
    FROM "CustomerBranch"
    WHERE "branchCode" ~ '^BRN-[0-9]+$'
  `;
  const currentMax = Number(maxRows[0]?.maxNum ?? 0);
  const rows = await tx.$queryRaw<Array<{ lastNumber: number }>>`
    INSERT INTO "TaskCounter" ("id", "lastNumber")
    VALUES ('BRN', ${currentMax + 1})
    ON CONFLICT ("id")
    DO UPDATE SET "lastNumber" = GREATEST("TaskCounter"."lastNumber", ${currentMax}) + 1
    RETURNING "lastNumber"
  `;
  const nextNumber = Number(rows[0]?.lastNumber ?? currentMax + 1);
  return formatBranchCode(nextNumber);
}

function buildBranchSearchMatch(
  q: string,
  city: string,
  state: string,
  location: string
): Prisma.CustomerBranchWhereInput {
  const clauses: Prisma.CustomerBranchWhereInput[] = [];
  if (q) {
    clauses.push({
      OR: [
        { branchCode: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { city: { contains: q, mode: "insensitive" } },
        { state: { contains: q, mode: "insensitive" } },
        { country: { contains: q, mode: "insensitive" } },
        { address: { contains: q, mode: "insensitive" } },
        { contactPerson: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (city) {
    clauses.push({ city: { equals: city, mode: "insensitive" } });
  }
  if (state) {
    clauses.push({ state: { equals: state, mode: "insensitive" } });
  }
  if (location) {
    clauses.push({
      OR: [
        { name: { contains: location, mode: "insensitive" } },
        { address: { contains: location, mode: "insensitive" } },
        { city: { contains: location, mode: "insensitive" } },
        { state: { contains: location, mode: "insensitive" } },
        { country: { contains: location, mode: "insensitive" } },
      ],
    });
  }
  return clauses.length > 0 ? { AND: clauses } : {};
}

function branchMatchesQueryText(
  branch: {
    branchCode: string;
    name: string;
    city: string | null;
    state: string | null;
    country: string | null;
    address: string | null;
    contactPerson: string | null;
    email: string | null;
    phone: string | null;
  },
  q: string,
  city: string,
  state: string,
  location: string
): boolean {
  const qLower = q.trim().toLowerCase();
  const locLower = location.trim().toLowerCase();
  const cityLower = city.trim().toLowerCase();
  const stateLower = state.trim().toLowerCase();

  let matched = false;
  if (qLower) {
    const haystack = [
      branch.branchCode,
      branch.name,
      branch.city,
      branch.state,
      branch.country,
      branch.address,
      branch.contactPerson,
      branch.email,
      branch.phone,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (haystack.includes(qLower)) matched = true;
  }
  if (cityLower && (branch.city ?? "").toLowerCase() === cityLower) {
    matched = true;
  }
  if (stateLower && (branch.state ?? "").toLowerCase() === stateLower) {
    matched = true;
  }
  if (locLower) {
    const locHay = [
      branch.name,
      branch.address,
      branch.city,
      branch.state,
      branch.country,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (locHay.includes(locLower)) matched = true;
  }
  return matched;
}

/**
 * Authorization scope limiting Employees strictly to Customers connected to their
 * assigned projects, tasks, or permitted issues.
 */
export function buildEmployeeCustomerAccessWhere(
  userId: string
): Prisma.CustomerWhereInput {
  return {
    OR: [
      {
        projects: {
          some: {
            OR: [
              { members: { some: { userId } } },
              { tasks: { some: { assigneeId: userId } } },
            ],
          },
        },
      },
      {
        issues: {
          some: {
            OR: [
              { reportedById: userId },
              { assignedToId: userId },
              { project: { members: { some: { userId } } } },
            ],
          },
        },
      },
    ],
  };
}

/**
 * Returns live PostgreSQL summary metrics for the Admin Customers directory strip.
 */
export async function getCustomerStatsSummary(): Promise<CustomerStatsSummary> {
  const [
    totalCustomers,
    activeCustomers,
    inactiveCustomers,
    totalBranches,
    activeBranches,
    totalAssociatedProjects,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.customer.count({ where: { status: CustomerStatus.ACTIVE } }),
    prisma.customer.count({ where: { status: CustomerStatus.INACTIVE } }),
    prisma.customerBranch.count(),
    prisma.customerBranch.count({ where: { status: CustomerStatus.ACTIVE } }),
    prisma.project.count({ where: { customerId: { not: null } } }),
  ]);

  return {
    totalCustomers,
    activeCustomers,
    inactiveCustomers,
    totalBranches,
    activeBranches,
    totalAssociatedProjects,
  };
}

/**
 * Distinct branch cities and states from PostgreSQL for dropdown filters.
 */
export async function getCustomerBranchFilterOptions(
  viewer?: { id: string; role: Role }
): Promise<{ cities: string[]; states: string[] }> {
  const where: Prisma.CustomerBranchWhereInput =
    viewer && viewer.role === Role.EMPLOYEE
      ? { customer: buildEmployeeCustomerAccessWhere(viewer.id) }
      : {};

  const rows = await prisma.customerBranch.findMany({
    where,
    select: { city: true, state: true },
  });

  const cities = Array.from(
    new Set(rows.map((r) => r.city?.trim()).filter((v): v is string => Boolean(v)))
  ).sort((a, b) => a.localeCompare(b));

  const states = Array.from(
    new Set(rows.map((r) => r.state?.trim()).filter((v): v is string => Boolean(v)))
  ).sort((a, b) => a.localeCompare(b));

  return { cities, states };
}

/**
 * Lists, searches, filters, sorts, and paginates registered customers.
 * Supports searching across customer fields AND branch ID / name / city / state / country.
 */
export async function listCustomers(query: {
  viewer?: { id: string; role: Role };
  q?: string;
  status?: CustomerStatusFilter;
  projectFilter?: CustomerProjectFilter;
  branchStatus?: CustomerBranchStatusFilter;
  city?: string;
  state?: string;
  location?: string;
  sort?: CustomerSortOption;
  page?: number;
  pageSize?: number;
}): Promise<CustomerListResult> {
  const q = query.q?.trim() ?? "";
  const status = query.status ?? "all";
  const projectFilter = query.projectFilter ?? "all";
  const branchStatus = query.branchStatus ?? "all";
  const city = query.city?.trim() ?? "";
  const state = query.state?.trim() ?? "";
  const location = query.location?.trim() ?? "";
  const sort = query.sort ?? "newest";
  const pageSize = Math.min(Math.max(query.pageSize ?? 10, 1), 50);
  const requestedPage = Math.max(query.page ?? 1, 1);

  const andClauses: Prisma.CustomerWhereInput[] = [];

  if (query.viewer && query.viewer.role === Role.EMPLOYEE) {
    andClauses.push(buildEmployeeCustomerAccessWhere(query.viewer.id));
  }

  if (status !== "all") {
    andClauses.push({ status });
  }

  if (projectFilter === "with_projects") {
    andClauses.push({ projects: { some: {} } });
  } else if (projectFilter === "without_projects") {
    andClauses.push({ projects: { none: {} } });
  }

  if (branchStatus === "with_active_branches") {
    andClauses.push({ branches: { some: { status: CustomerStatus.ACTIVE } } });
  } else if (branchStatus === "with_inactive_branches") {
    andClauses.push({ branches: { some: { status: CustomerStatus.INACTIVE } } });
  } else if (branchStatus === "without_branches") {
    andClauses.push({ branches: { none: {} } });
  }

  if (city) {
    andClauses.push({
      branches: { some: { city: { equals: city, mode: "insensitive" } } },
    });
  }

  if (state) {
    andClauses.push({
      branches: { some: { state: { equals: state, mode: "insensitive" } } },
    });
  }

  if (location) {
    andClauses.push({
      branches: {
        some: {
          OR: [
            { name: { contains: location, mode: "insensitive" } },
            { address: { contains: location, mode: "insensitive" } },
            { city: { contains: location, mode: "insensitive" } },
            { state: { contains: location, mode: "insensitive" } },
            { country: { contains: location, mode: "insensitive" } },
          ],
        },
      },
    });
  }

  if (q) {
    const branchQ = buildBranchSearchMatch(q, "", "", "");
    andClauses.push({
      OR: [
        { customerCode: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { contactPerson: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { industry: { contains: q, mode: "insensitive" } },
        { website: { contains: q, mode: "insensitive" } },
        { branches: { some: branchQ } },
      ],
    });
  }

  const where: Prisma.CustomerWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {};

  const orderBy: Prisma.CustomerOrderByWithRelationInput =
    sort === "oldest"
      ? { createdAt: "asc" }
      : sort === "name_asc"
        ? { name: "asc" }
        : sort === "name_desc"
          ? { name: "desc" }
          : sort === "projects_desc"
            ? { projects: { _count: "desc" } }
            : { createdAt: "desc" };

  const totalCount = await prisma.customer.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const rows = await prisma.customer.findMany({
    where,
    orderBy,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
    include: {
      branches: {
        orderBy: [{ status: "asc" }, { name: "asc" }],
        select: {
          id: true,
          branchCode: true,
          name: true,
          address: true,
          city: true,
          state: true,
          country: true,
          contactPerson: true,
          phone: true,
          email: true,
          status: true,
          _count: {
            select: { projects: true },
          },
        },
      },
      _count: {
        select: { projects: true, branches: true },
      },
    },
  });

  return {
    customers: rows.map((row) => ({
      id: row.id,
      customerCode: row.customerCode,
      name: row.name,
      contactPerson: row.contactPerson,
      email: row.email,
      phone: row.phone,
      industry: row.industry,
      address: row.address,
      website: row.website,
      notes: row.notes,
      status: row.status,
      archivedAt: row.archivedAt,
      createdAt: row.createdAt,
      projectCount: row._count.projects,
      branchCount: row._count.branches,
      activeBranchCount: row.branches.filter(
        (b) => b.status === CustomerStatus.ACTIVE
      ).length,
      branches: row.branches.map((b) => ({
        id: b.id,
        branchCode: b.branchCode,
        name: b.name,
        city: b.city,
        state: b.state,
        country: b.country,
        contactPerson: b.contactPerson,
        phone: b.phone,
        email: b.email,
        status: b.status,
        projectCount: b._count.projects,
        isSearchMatch: branchMatchesQueryText(b, q, city, state, location),
      })),
    })),
    totalCount,
    totalPages,
    currentPage,
    pageSize,
  };
}

/**
 * Returns customers (and their branches/sub-branches) selectable in project, task,
 * ticket, bug, and filter dropdowns. Scoped for Employee viewers to permitted records.
 */
export async function getCustomerSelectOptions(
  includeCustomerId?: string | null,
  viewer?: { id: string; role: Role }
): Promise<CustomerSelectOption[]> {
  const scopeWhere: Prisma.CustomerWhereInput =
    viewer && viewer.role === Role.EMPLOYEE
      ? buildEmployeeCustomerAccessWhere(viewer.id)
      : {};

  const statusWhere: Prisma.CustomerWhereInput = includeCustomerId
    ? {
        OR: [
          { status: CustomerStatus.ACTIVE },
          { id: includeCustomerId },
        ],
      }
    : { status: CustomerStatus.ACTIVE };

  return prisma.customer.findMany({
    where: { AND: [scopeWhere, statusWhere] },
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      customerCode: true,
      name: true,
      contactPerson: true,
      email: true,
      status: true,
      branches: {
        orderBy: [{ parentBranchId: "asc" }, { name: "asc" }],
        select: {
          id: true,
          branchCode: true,
          name: true,
          parentBranchId: true,
          city: true,
          state: true,
          country: true,
          status: true,
          story: true,
        },
      },
    },
  });
}

/**
 * Loads complete Customer Dashboard data: company details, branches with contacts/locations,
 * KPI metrics, projects, tasks & statuses, issues/bugs/tickets, and activity timeline.
 * When viewer is EMPLOYEE, verifies access and filters projects/tasks/issues/activities strictly
 * to authorized records without leaking unrelated customer or confidential records.
 */
export async function getCustomerById(
  customerId: string,
  viewer?: { id: string; role: Role }
): Promise<CustomerDetailResult | null> {
  const isEmployee = viewer?.role === Role.EMPLOYEE;

  const row = await prisma.customer.findFirst({
    where: {
      id: customerId,
      ...(isEmployee && viewer ? buildEmployeeCustomerAccessWhere(viewer.id) : {}),
    },
    include: {
      branches: {
        orderBy: [{ createdAt: "asc" }],
        include: {
          projects: {
            where:
              isEmployee && viewer
                ? {
                    OR: [
                      { members: { some: { userId: viewer.id } } },
                      { tasks: { some: { assigneeId: viewer.id } } },
                    ],
                  }
                : undefined,
            orderBy: [{ createdAt: "desc" }],
            select: { id: true, name: true, status: true },
          },
          tasks: {
            where:
              isEmployee && viewer
                ? {
                    OR: [
                      { assigneeId: viewer.id },
                      { project: { members: { some: { userId: viewer.id } } } },
                    ],
                  }
                : undefined,
            orderBy: [{ createdAt: "desc" }],
            select: {
              id: true,
              issueKey: true,
              title: true,
              status: true,
              projectId: true,
            },
          },
          issues: {
            where:
              isEmployee && viewer
                ? {
                    OR: [
                      { reportedById: viewer.id },
                      { assignedToId: viewer.id },
                      { project: { members: { some: { userId: viewer.id } } } },
                    ],
                  }
                : undefined,
            orderBy: [{ createdAt: "desc" }],
            select: {
              id: true,
              ticketKey: true,
              kind: true,
              title: true,
              status: true,
              priority: true,
            },
          },
        },
      },
      projects: {
        where:
          isEmployee && viewer
            ? {
                OR: [
                  { members: { some: { userId: viewer.id } } },
                  { tasks: { some: { assigneeId: viewer.id } } },
                ],
              }
            : undefined,
        orderBy: [{ createdAt: "desc" }],
        include: {
          branch: {
            select: {
              id: true,
              branchCode: true,
              name: true,
              city: true,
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
                },
              },
            },
          },
          tasks: {
            where:
              isEmployee && viewer
                ? {
                    OR: [
                      { assigneeId: viewer.id },
                      { project: { members: { some: { userId: viewer.id } } } },
                    ],
                  }
                : undefined,
            orderBy: [{ createdAt: "desc" }],
            select: {
              id: true,
              issueKey: true,
              title: true,
              status: true,
              priority: true,
              dueDate: true,
              branchId: true,
              branch: { select: { name: true } },
              assignee: { select: { name: true, email: true } },
            },
          },
        },
      },
    },
  });

  if (!row) {
    return null;
  }

  const projectIds = row.projects.map((p) => p.id);

  const [issueRows, activityRows] = await Promise.all([
    prisma.issue.findMany({
      where: {
        AND: [
          {
            OR: [
              { customerId: row.id },
              ...(projectIds.length > 0 ? [{ projectId: { in: projectIds } }] : []),
            ],
          },
          ...(isEmployee && viewer
            ? [
                {
                  OR: [
                    { reportedById: viewer.id },
                    { assignedToId: viewer.id },
                    { project: { members: { some: { userId: viewer.id } } } },
                  ],
                },
              ]
            : []),
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        ticketKey: true,
        kind: true,
        title: true,
        priority: true,
        status: true,
        createdAt: true,
        branch: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
        reportedBy: { select: { name: true, email: true } },
      },
    }),
    prisma.activity.findMany({
      where: {
        OR: [
          { customerId: row.id },
          ...(projectIds.length > 0 ? [{ projectId: { in: projectIds } }] : []),
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      take: 30,
      include: {
        actor: { select: { name: true, email: true } },
      },
    }),
  ]);

  const nodeMap = new Map<string, CustomerBranchNode>();
  for (const b of row.branches) {
    nodeMap.set(b.id, {
      id: b.id,
      branchCode: b.branchCode,
      customerId: b.customerId,
      parentBranchId: b.parentBranchId,
      name: b.name,
      address: b.address,
      city: b.city,
      state: b.state,
      country: b.country,
      contactPerson: b.contactPerson,
      email: b.email,
      phone: b.phone,
      status: b.status,
      archivedAt: b.archivedAt,
      story: b.story,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
      projects: b.projects,
      tasks: b.tasks,
      issues: b.issues,
      subBranches: [],
    });
  }

  const roots: CustomerBranchNode[] = [];
  for (const node of nodeMap.values()) {
    if (node.parentBranchId && nodeMap.has(node.parentBranchId)) {
      nodeMap.get(node.parentBranchId)!.subBranches.push(node);
    } else {
      roots.push(node);
    }
  }

  const tasks: CustomerDashboardTaskItem[] = [];
  for (const p of row.projects) {
    for (const t of p.tasks) {
      tasks.push({
        id: t.id,
        issueKey: t.issueKey,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        projectId: p.id,
        projectName: p.name,
        branchId: t.branchId ?? p.branch?.id ?? null,
        branchName: t.branch?.name ?? p.branch?.name ?? null,
        assigneeName: t.assignee?.name ?? t.assignee?.email ?? null,
      });
    }
  }

  const activeProjects = row.projects.filter(
    (p) => p.status === ProjectStatus.ACTIVE || p.status === ProjectStatus.IN_PROGRESS
  ).length;
  const completedProjects = row.projects.filter(
    (p) => p.status === ProjectStatus.COMPLETED
  ).length;

  const activeBranches = row.branches.filter(
    (b) => b.status === CustomerStatus.ACTIVE
  ).length;

  const issues: CustomerDashboardIssueItem[] = issueRows.map((i) => ({
    id: i.id,
    ticketKey: i.ticketKey,
    kind: i.kind,
    title: i.title,
    priority: i.priority,
    status: i.status,
    createdAt: i.createdAt,
    branchId: i.branch?.id ?? null,
    branchName: i.branch?.name ?? null,
    projectId: i.project?.id ?? null,
    projectName: i.project?.name ?? null,
    reportedByName: i.reportedBy.name ?? i.reportedBy.email,
  }));

  return {
    customer: {
      id: row.id,
      customerCode: row.customerCode,
      name: row.name,
      contactPerson: row.contactPerson,
      email: row.email,
      phone: row.phone,
      industry: row.industry,
      address: row.address,
      website: row.website,
      notes: isEmployee ? null : row.notes,
      status: row.status,
      archivedAt: row.archivedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      projectCount: row.projects.length,
      branchCount: row.branches.length,
      activeBranchCount: activeBranches,
    },
    stats: {
      totalBranches: row.branches.length,
      activeBranches,
      totalProjects: row.projects.length,
      activeProjects,
      completedProjects,
      totalTasks: tasks.length,
      todoTasks: tasks.filter((t) => t.status === TaskStatus.TODO).length,
      inProgressTasks: tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length,
      inReviewTasks: tasks.filter((t) => t.status === TaskStatus.IN_REVIEW).length,
      doneTasks: tasks.filter((t) => t.status === TaskStatus.DONE).length,
      totalIssues: issues.length,
      openTickets: issues.filter(
        (i) =>
          i.kind === IssueKind.TICKET &&
          i.status !== IssueStatus.RESOLVED &&
          i.status !== IssueStatus.CLOSED
      ).length,
      openBugs: issues.filter(
        (i) =>
          i.kind === IssueKind.BUG &&
          i.status !== IssueStatus.VERIFIED &&
          i.status !== IssueStatus.CLOSED
      ).length,
    },
    branches: roots,
    projects: row.projects.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      startDate: p.startDate,
      deadline: p.deadline,
      taskCount: p.tasks.length,
      completedTaskCount: p.tasks.filter((t) => t.status === TaskStatus.DONE).length,
      branch: p.branch,
      createdBy: p.createdBy,
      members: p.members.map((m) => m.user),
    })),
    tasks,
    issues,
    activities: activityRows.map((a) => ({
      id: a.id,
      category: a.category,
      action: a.action,
      actorName: a.actor.name ?? a.actor.email,
      createdAt: a.createdAt,
    })),
  };
}

/**
 * Loads dedicated Branch Details page data (branch profile, parent customer,
 * sub-branches, projects, tasks, issues/bugs/tickets, and branch activity).
 */
export async function getCustomerBranchById(
  branchId: string,
  customerId?: string,
  viewer?: { id: string; role: Role }
): Promise<BranchDetailResult | null> {
  const isEmployee = viewer?.role === Role.EMPLOYEE;

  const branch = await prisma.customerBranch.findFirst({
    where: {
      id: branchId,
      ...(customerId ? { customerId } : {}),
      ...(isEmployee && viewer
        ? { customer: buildEmployeeCustomerAccessWhere(viewer.id) }
        : {}),
    },
    include: {
      customer: {
        select: {
          id: true,
          customerCode: true,
          name: true,
          status: true,
          email: true,
          phone: true,
        },
      },
      parentBranch: {
        select: { id: true, branchCode: true, name: true },
      },
      subBranches: {
        orderBy: [{ name: "asc" }],
        select: {
          id: true,
          branchCode: true,
          name: true,
          city: true,
          state: true,
          country: true,
          status: true,
        },
      },
      projects: {
        where:
          isEmployee && viewer
            ? {
                OR: [
                  { members: { some: { userId: viewer.id } } },
                  { tasks: { some: { assigneeId: viewer.id } } },
                ],
              }
            : undefined,
        orderBy: [{ createdAt: "desc" }],
        include: {
          createdBy: { select: { name: true, email: true } },
          tasks: {
            select: { status: true },
          },
        },
      },
    },
  });

  if (!branch) {
    return null;
  }

  const branchProjectIds = branch.projects.map((p) => p.id);

  const [taskRows, issueRows, activityRows] = await Promise.all([
    prisma.task.findMany({
      where: {
        AND: [
          {
            OR: [
              { branchId: branch.id },
              ...(branchProjectIds.length > 0
                ? [{ projectId: { in: branchProjectIds } }]
                : []),
            ],
          },
          ...(isEmployee && viewer
            ? [
                {
                  OR: [
                    { assigneeId: viewer.id },
                    { project: { members: { some: { userId: viewer.id } } } },
                  ],
                },
              ]
            : []),
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      select: {
        id: true,
        issueKey: true,
        title: true,
        status: true,
        priority: true,
        dueDate: true,
        projectId: true,
        project: { select: { name: true } },
        assignee: { select: { name: true, email: true } },
      },
    }),
    prisma.issue.findMany({
      where: {
        AND: [
          {
            OR: [
              { branchId: branch.id },
              ...(branchProjectIds.length > 0
                ? [{ projectId: { in: branchProjectIds } }]
                : []),
            ],
          },
          ...(isEmployee && viewer
            ? [
                {
                  OR: [
                    { reportedById: viewer.id },
                    { assignedToId: viewer.id },
                    { project: { members: { some: { userId: viewer.id } } } },
                  ],
                },
              ]
            : []),
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      select: {
        id: true,
        ticketKey: true,
        kind: true,
        title: true,
        priority: true,
        status: true,
        createdAt: true,
        project: { select: { id: true, name: true } },
        reportedBy: { select: { name: true, email: true } },
      },
    }),
    prisma.activity.findMany({
      where: {
        OR: [
          { branchId: branch.id },
          ...(branchProjectIds.length > 0
            ? [{ projectId: { in: branchProjectIds } }]
            : []),
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      take: 25,
      include: {
        actor: { select: { name: true, email: true } },
      },
    }),
  ]);

  const tasks: CustomerDashboardTaskItem[] = taskRows.map((t) => ({
    id: t.id,
    issueKey: t.issueKey,
    title: t.title,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate,
    projectId: t.projectId,
    projectName: t.project.name,
    branchId: branch.id,
    branchName: branch.name,
    assigneeName: t.assignee?.name ?? t.assignee?.email ?? null,
  }));

  const issues: CustomerDashboardIssueItem[] = issueRows.map((i) => ({
    id: i.id,
    ticketKey: i.ticketKey,
    kind: i.kind,
    title: i.title,
    priority: i.priority,
    status: i.status,
    createdAt: i.createdAt,
    branchId: branch.id,
    branchName: branch.name,
    projectId: i.project?.id ?? null,
    projectName: i.project?.name ?? null,
    reportedByName: i.reportedBy.name ?? i.reportedBy.email,
  }));

  return {
    branch: {
      id: branch.id,
      branchCode: branch.branchCode,
      customerId: branch.customerId,
      parentBranchId: branch.parentBranchId,
      name: branch.name,
      address: branch.address,
      city: branch.city,
      state: branch.state,
      country: branch.country,
      contactPerson: branch.contactPerson,
      email: branch.email,
      phone: branch.phone,
      status: branch.status,
      archivedAt: branch.archivedAt,
      story: branch.story,
      createdAt: branch.createdAt,
      updatedAt: branch.updatedAt,
    },
    customer: branch.customer,
    parentBranch: branch.parentBranch,
    subBranches: branch.subBranches,
    stats: {
      totalProjects: branch.projects.length,
      activeProjects: branch.projects.filter(
        (p) =>
          p.status === ProjectStatus.ACTIVE ||
          p.status === ProjectStatus.IN_PROGRESS
      ).length,
      completedProjects: branch.projects.filter(
        (p) => p.status === ProjectStatus.COMPLETED
      ).length,
      totalTasks: tasks.length,
      doneTasks: tasks.filter((t) => t.status === TaskStatus.DONE).length,
      totalIssues: issues.length,
      openTickets: issues.filter(
        (i) =>
          i.kind === IssueKind.TICKET &&
          i.status !== IssueStatus.RESOLVED &&
          i.status !== IssueStatus.CLOSED
      ).length,
      openBugs: issues.filter(
        (i) =>
          i.kind === IssueKind.BUG &&
          i.status !== IssueStatus.VERIFIED &&
          i.status !== IssueStatus.CLOSED
      ).length,
    },
    projects: branch.projects.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      startDate: p.startDate,
      deadline: p.deadline,
      taskCount: p.tasks.length,
      completedTaskCount: p.tasks.filter((t) => t.status === TaskStatus.DONE)
        .length,
      createdByName: p.createdBy.name ?? p.createdBy.email,
    })),
    tasks,
    issues,
    activities: activityRows.map((a) => ({
      id: a.id,
      category: a.category,
      action: a.action,
      actorName: a.actor.name ?? a.actor.email,
      createdAt: a.createdAt,
    })),
  };
}
