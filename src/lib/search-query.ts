import { Role, type Prisma, type PrismaClient } from "@prisma/client";
import type {
  GlobalSearchItem,
  GlobalSearchResponse,
  SearchResultType,
} from "@/lib/search-types";

export interface ScopedSearchUser {
  id: string;
  role: Role;
}

export interface ExecuteGlobalSearchInput {
  user: ScopedSearchUser;
  query: string;
  type?: SearchResultType;
  page?: number;
  pageSize?: number;
}

export function buildCustomerSearchWhere(
  user: ScopedSearchUser,
  query: string,
): Prisma.CustomerWhereInput {
  const textMatch: Prisma.CustomerWhereInput = {
    OR: [
      { customerCode: { contains: query, mode: "insensitive" } },
      { name: { contains: query, mode: "insensitive" } },
      { contactPerson: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
      { phone: { contains: query, mode: "insensitive" } },
    ],
  };

  if (user.role === Role.ADMIN) {
    return textMatch;
  }

  return {
    AND: [
      {
        OR: [
          {
            projects: {
              some: {
                OR: [
                  { members: { some: { userId: user.id } } },
                  { tasks: { some: { assigneeId: user.id } } },
                ],
              },
            },
          },
          {
            issues: {
              some: {
                OR: [
                  { reportedById: user.id },
                  { assignedToId: user.id },
                ],
              },
            },
          },
        ],
      },
      textMatch,
    ],
  };
}

export function buildBranchSearchWhere(
  user: ScopedSearchUser,
  query: string,
): Prisma.CustomerBranchWhereInput {
  const textMatch: Prisma.CustomerBranchWhereInput = {
    OR: [
      { branchCode: { contains: query, mode: "insensitive" } },
      { name: { contains: query, mode: "insensitive" } },
      { city: { contains: query, mode: "insensitive" } },
      { state: { contains: query, mode: "insensitive" } },
      { country: { contains: query, mode: "insensitive" } },
    ],
  };

  if (user.role === Role.ADMIN) {
    return textMatch;
  }

  return {
    AND: [
      {
        customer: {
          projects: {
            some: {
              OR: [
                { members: { some: { userId: user.id } } },
                { tasks: { some: { assigneeId: user.id } } },
              ],
            },
          },
        },
      },
      textMatch,
    ],
  };
}

export function buildProjectSearchWhere(
  user: ScopedSearchUser,
  query: string,
): Prisma.ProjectWhereInput {
  const textMatch: Prisma.ProjectWhereInput = {
    OR: [
      { name: { contains: query, mode: "insensitive" } },
      { description: { contains: query, mode: "insensitive" } },
      { customer: { name: { contains: query, mode: "insensitive" } } },
      { branch: { name: { contains: query, mode: "insensitive" } } },
    ],
  };

  if (user.role === Role.ADMIN) {
    return textMatch;
  }

  return {
    AND: [{ members: { some: { userId: user.id } } }, textMatch],
  };
}

export function buildTaskSearchWhere(
  user: ScopedSearchUser,
  query: string,
  issueKeyOnly: boolean,
): Prisma.TaskWhereInput {
  const textMatch: Prisma.TaskWhereInput = issueKeyOnly
    ? { issueKey: { contains: query, mode: "insensitive" } }
    : {
        OR: [
          { issueKey: { contains: query, mode: "insensitive" } },
          { title: { contains: query, mode: "insensitive" } },
          { description: { contains: query, mode: "insensitive" } },
        ],
      };

  if (user.role === Role.ADMIN) {
    return textMatch;
  }

  return {
    AND: [{ assigneeId: user.id }, textMatch],
  };
}

export function buildEmployeeSearchWhere(query: string): Prisma.UserWhereInput {
  return {
    role: Role.EMPLOYEE,
    deletedAt: null,
    OR: [
      { name: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
      { employeeId: { contains: query, mode: "insensitive" } },
    ],
  };
}

function mapCustomerItem(
  c: {
    id: string;
    customerCode: string;
    name: string;
    industry: string | null;
    status: string;
    updatedAt: Date;
    _count: { branches: number; projects: number };
  },
  basePath: string,
): GlobalSearchItem {
  return {
    id: c.id,
    kind: "CUSTOMER",
    title: c.name,
    subtitle: `${c._count.branches} branches · ${c._count.projects} projects${
      c.industry ? ` · ${c.industry}` : ""
    }`,
    badge: c.customerCode,
    meta: c.status,
    href: `${basePath}/customers/${c.id}`,
    updatedAt: c.updatedAt.toISOString(),
  };
}

function mapBranchItem(
  b: {
    id: string;
    branchCode: string;
    name: string;
    city: string | null;
    state: string | null;
    country: string | null;
    status: string;
    updatedAt: Date;
    customer: { id: string; customerCode: string; name: string };
  },
  basePath: string,
): GlobalSearchItem {
  const loc = [b.city, b.state, b.country].filter(Boolean).join(", ");
  return {
    id: b.id,
    kind: "BRANCH",
    title: b.name,
    subtitle: `${b.customer.customerCode} · ${b.customer.name}${
      loc ? ` · ${loc}` : ""
    }`,
    badge: b.branchCode,
    meta: b.status,
    href: `${basePath}/customers/${b.customer.id}/branches/${b.id}`,
    updatedAt: b.updatedAt.toISOString(),
  };
}

function mapProjectItem(
  project: {
    id: string;
    name: string;
    description: string | null;
    status: string;
    updatedAt: Date;
    customer: { name: string } | null;
    branch: { name: string } | null;
    _count: { tasks: number; members: number };
  },
  basePath: string,
): GlobalSearchItem {
  const orgCtx = project.customer
    ? `${project.customer.name}${project.branch ? ` (${project.branch.name})` : ""}`
    : null;
  return {
    id: project.id,
    kind: "PROJECT",
    title: project.name,
    subtitle:
      orgCtx ??
      project.description?.trim() ??
      `${project._count.tasks} tasks · ${project._count.members} members`,
    badge: project.status.replaceAll("_", " "),
    meta: `${project._count.tasks} tasks`,
    href: `${basePath}/projects/${project.id}`,
    updatedAt: project.updatedAt.toISOString(),
  };
}

function mapTaskItem(
  task: {
    id: string;
    issueKey: string;
    title: string;
    status: string;
    priority: string;
    updatedAt: Date;
    project: { name: string };
    assignee: { name: string | null } | null;
  },
  basePath: string,
): GlobalSearchItem {
  return {
    id: task.id,
    kind: "TASK",
    title: task.title,
    subtitle: `${task.project.name}${
      task.assignee?.name
        ? ` · ${task.assignee.name}`
        : task.assignee
          ? " · Assigned"
          : " · Unassigned"
    }`,
    badge: task.issueKey,
    meta: `${task.priority} · ${task.status.replaceAll("_", " ")}`,
    href: `${basePath}/tasks/${task.id}`,
    updatedAt: task.updatedAt.toISOString(),
  };
}

function mapEmployeeItem(employee: {
  id: string;
  name: string | null;
  email: string;
  isActive: boolean;
  updatedAt: Date;
}): GlobalSearchItem {
  return {
    id: employee.id,
    kind: "EMPLOYEE",
    title: employee.name ?? employee.email,
    subtitle: employee.email,
    badge: employee.isActive ? "Active" : "Inactive",
    meta: "Employee",
    href: `/admin/employees/${employee.id}`,
    updatedAt: employee.updatedAt.toISOString(),
  };
}

function computeRelevanceScore(item: GlobalSearchItem, queryLower: string): number {
  const badgeLower = item.badge.toLowerCase();
  const titleLower = item.title.toLowerCase();

  if (badgeLower === queryLower) return 100;
  if (badgeLower.startsWith(queryLower)) return 85;
  if (titleLower === queryLower) return 80;
  if (titleLower.startsWith(queryLower)) return 65;
  if (badgeLower.includes(queryLower)) return 55;
  if (titleLower.includes(queryLower)) return 40;
  return 10;
}

export async function runGlobalSearch(
  db: PrismaClient,
  input: ExecuteGlobalSearchInput,
): Promise<GlobalSearchResponse> {
  const query = input.query.trim();
  const type: SearchResultType = input.type ?? "ALL";
  const pageSize = Math.min(Math.max(input.pageSize ?? 8, 1), 20);
  const requestedPage = Math.max(input.page ?? 1, 1);
  const isAdmin = input.user.role === Role.ADMIN;
  const basePath = isAdmin ? "/admin" : "/employee";

  if (query.length < 1) {
    return {
      query: "",
      type,
      items: [],
      total: 0,
      page: 1,
      pageSize,
      totalPages: 1,
      counts: {
        customers: 0,
        branches: 0,
        projects: 0,
        tasks: 0,
        issueKeys: 0,
        employees: 0,
      },
    };
  }

  const customerWhere = buildCustomerSearchWhere(input.user, query);
  const branchWhere = buildBranchSearchWhere(input.user, query);
  const projectWhere = buildProjectSearchWhere(input.user, query);
  const taskWhere = buildTaskSearchWhere(input.user, query, false);
  const issueKeyWhere = buildTaskSearchWhere(input.user, query, true);
  const employeeWhere = buildEmployeeSearchWhere(query);

  const [
    customerCount,
    branchCount,
    projectCount,
    taskCount,
    issueKeyCount,
    employeeCount,
  ] = await Promise.all([
    db.customer.count({ where: customerWhere }),
    db.customerBranch.count({ where: branchWhere }),
    db.project.count({ where: projectWhere }),
    db.task.count({ where: taskWhere }),
    db.task.count({ where: issueKeyWhere }),
    isAdmin ? db.user.count({ where: employeeWhere }) : Promise.resolve(0),
  ]);

  const counts = {
    customers: customerCount,
    branches: branchCount,
    projects: projectCount,
    tasks: taskCount,
    issueKeys: issueKeyCount,
    employees: employeeCount,
  };

  if (type === "CUSTOMER") {
    const total = customerCount;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);

    const customers = await db.customer.findMany({
      where: customerWhere,
      select: {
        id: true,
        customerCode: true,
        name: true,
        industry: true,
        status: true,
        updatedAt: true,
        _count: { select: { branches: true, projects: true } },
      },
      orderBy: [{ name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      query,
      type,
      items: customers.map((c) => mapCustomerItem(c, basePath)),
      total,
      page,
      pageSize,
      totalPages,
      counts,
    };
  }

  if (type === "BRANCH") {
    const total = branchCount;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);

    const branches = await db.customerBranch.findMany({
      where: branchWhere,
      select: {
        id: true,
        branchCode: true,
        name: true,
        city: true,
        state: true,
        country: true,
        status: true,
        updatedAt: true,
        customer: { select: { id: true, customerCode: true, name: true } },
      },
      orderBy: [{ name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      query,
      type,
      items: branches.map((b) => mapBranchItem(b, basePath)),
      total,
      page,
      pageSize,
      totalPages,
      counts,
    };
  }

  if (type === "PROJECT") {
    const total = projectCount;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);

    const projects = await db.project.findMany({
      where: projectWhere,
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        updatedAt: true,
        customer: { select: { name: true } },
        branch: { select: { name: true } },
        _count: { select: { tasks: true, members: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      query,
      type,
      items: projects.map((p) => mapProjectItem(p, basePath)),
      total,
      page,
      pageSize,
      totalPages,
      counts,
    };
  }

  if (type === "TASK" || type === "ISSUE_KEY") {
    const issueKeyOnly = type === "ISSUE_KEY";
    const total = issueKeyOnly ? issueKeyCount : taskCount;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);

    const tasks = await db.task.findMany({
      where: issueKeyOnly ? issueKeyWhere : taskWhere,
      select: {
        id: true,
        issueKey: true,
        title: true,
        status: true,
        priority: true,
        updatedAt: true,
        project: { select: { name: true } },
        assignee: { select: { name: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      query,
      type,
      items: tasks.map((t) => mapTaskItem(t, basePath)),
      total,
      page,
      pageSize,
      totalPages,
      counts,
    };
  }

  if (type === "EMPLOYEE") {
    if (!isAdmin) {
      return {
        query,
        type,
        items: [],
        total: 0,
        page: 1,
        pageSize,
        totalPages: 1,
        counts,
      };
    }

    const total = employeeCount;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);

    const employees = await db.user.findMany({
      where: employeeWhere,
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        updatedAt: true,
      },
      orderBy: [{ name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      query,
      type,
      items: employees.map(mapEmployeeItem),
      total,
      page,
      pageSize,
      totalPages,
      counts,
    };
  }

  const total =
    customerCount +
    branchCount +
    projectCount +
    taskCount +
    (isAdmin ? employeeCount : 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const windowLimit = Math.min(page * pageSize, 100);

  const [customers, branches, projects, tasks, employees] = await Promise.all([
    db.customer.findMany({
      where: customerWhere,
      select: {
        id: true,
        customerCode: true,
        name: true,
        industry: true,
        status: true,
        updatedAt: true,
        _count: { select: { branches: true, projects: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: windowLimit,
    }),
    db.customerBranch.findMany({
      where: branchWhere,
      select: {
        id: true,
        branchCode: true,
        name: true,
        city: true,
        state: true,
        country: true,
        status: true,
        updatedAt: true,
        customer: { select: { id: true, customerCode: true, name: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: windowLimit,
    }),
    db.project.findMany({
      where: projectWhere,
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        updatedAt: true,
        customer: { select: { name: true } },
        branch: { select: { name: true } },
        _count: { select: { tasks: true, members: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: windowLimit,
    }),
    db.task.findMany({
      where: taskWhere,
      select: {
        id: true,
        issueKey: true,
        title: true,
        status: true,
        priority: true,
        updatedAt: true,
        project: { select: { name: true } },
        assignee: { select: { name: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
      take: windowLimit,
    }),
    isAdmin
      ? db.user.findMany({
          where: employeeWhere,
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            updatedAt: true,
          },
          orderBy: [{ updatedAt: "desc" }],
          take: windowLimit,
        })
      : Promise.resolve([]),
  ]);

  const combined: GlobalSearchItem[] = [
    ...customers.map((c) => mapCustomerItem(c, basePath)),
    ...branches.map((b) => mapBranchItem(b, basePath)),
    ...tasks.map((t) => mapTaskItem(t, basePath)),
    ...projects.map((p) => mapProjectItem(p, basePath)),
    ...employees.map(mapEmployeeItem),
  ];

  const queryLower = query.toLowerCase();
  combined.sort((a, b) => {
    const scoreDiff =
      computeRelevanceScore(b, queryLower) - computeRelevanceScore(a, queryLower);
    if (scoreDiff !== 0) return scoreDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const start = (page - 1) * pageSize;
  const pagedItems = combined.slice(start, start + pageSize);

  return {
    query,
    type: "ALL",
    items: pagedItems,
    total,
    page,
    pageSize,
    totalPages,
    counts,
  };
}
