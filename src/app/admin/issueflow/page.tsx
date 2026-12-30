import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import {
  getIssueFlowFormOptions,
  getIssueFlowStats,
  listCustomerIssues,
} from "@/lib/issueflow";
import { IssueFlowWorkspaceClient } from "@/components/issueflow/IssueFlowWorkspaceClient";

export const metadata: Metadata = {
  title: "IssueFlow — Admin | ProjectFlow",
  description:
    "Unified IssueFlow customer issue management integrated inside ProjectFlow.",
};

interface SearchParams {
  q?: string;
  customerId?: string;
  branchId?: string;
  status?: string;
  priority?: string;
  assigneeId?: string;
  archived?: string;
  page?: string;
}

async function AdminIssueFlowContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<SearchParams>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const params = await searchParamsPromise;

  const q = params.q?.trim() ?? "";
  const customerId = params.customerId?.trim() || "all";
  const branchId = params.branchId?.trim() || "all";
  const status = params.status?.trim() || "all";
  const priority = params.priority?.trim() || "all";
  const assigneeId = params.assigneeId?.trim() || "all";
  const archived =
    params.archived === "archived" || params.archived === "all"
      ? params.archived
      : "active";
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [list, stats, options] = await Promise.all([
    listCustomerIssues({
      q,
      customerId,
      branchId,
      status,
      priority,
      assigneeId,
      archived,
      page,
      pageSize: 20,
    }),
    getIssueFlowStats({ customerId, branchId }),
    getIssueFlowFormOptions(),
  ]);

  return (
    <IssueFlowWorkspaceClient
      role={admin.role}
      timeZone={options.timeZone}
      issues={list.issues}
      totalCount={list.totalCount}
      totalPages={list.totalPages}
      currentPage={list.currentPage}
      stats={stats}
      customers={options.customers}
      employees={options.employees}
      initialFilters={{
        q,
        customerId,
        branchId,
        status,
        priority,
        assigneeId,
        archived,
      }}
    />
  );
}

export default function AdminIssueFlowPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminIssueFlowContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
