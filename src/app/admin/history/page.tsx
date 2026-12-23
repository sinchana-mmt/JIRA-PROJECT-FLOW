import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerSelectOptions } from "@/lib/customers";
import { listActivityHistory } from "@/lib/history";
import { prisma } from "@/lib/prisma";
import { HistoryTimelineClient } from "@/components/history/HistoryTimelineClient";

export const metadata: Metadata = {
  title: "History — Admin | ProjectFlow",
  description:
    "Organization-wide audit history across customers, branches, projects, tasks, and issues.",
};

interface HistorySearchParams {
  q?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  category?: string;
  page?: string;
}

async function AdminHistoryContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<HistorySearchParams>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const params = await searchParamsPromise;

  const q = params.q?.trim() ?? "";
  const customerId = params.customerId?.trim() || "all";
  const branchId = params.branchId?.trim() || "all";
  const projectId = params.projectId?.trim() || "all";
  const category = params.category?.trim() || "all";
  const page = Number(params.page) || 1;

  const [history, customers, projects] = await Promise.all([
    listActivityHistory({
      viewer: { id: admin.id, role: admin.role },
      q,
      customerId,
      branchId,
      projectId,
      category,
      page,
      pageSize: 20,
    }),
    getCustomerSelectOptions(),
    prisma.project.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, customerId: true, branchId: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Activity &amp; History
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Complete audit log of updates across Customers, Branches, Projects,
          Tasks, and Issues.
        </p>
      </div>

      <HistoryTimelineClient
        role={admin.role}
        entries={history.entries}
        categories={history.categories}
        customers={customers}
        projects={projects}
        totalCount={history.totalCount}
        totalPages={history.totalPages}
        currentPage={history.currentPage}
        initialQuery={q}
        initialCustomerId={customerId}
        initialBranchId={branchId}
        initialProjectId={projectId}
        initialCategory={category}
      />
    </div>
  );
}

export default function AdminHistoryPage({
  searchParams,
}: {
  searchParams: Promise<HistorySearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminHistoryContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
