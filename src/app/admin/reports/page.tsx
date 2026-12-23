import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getAdminReportsData } from "@/lib/reports";
import { AdminReportsClient } from "@/components/reports/AdminReportsClient";

export const metadata: Metadata = {
  title: "Reports & Workload — Admin | ProjectFlow",
};

async function AdminReportsContent({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    from?: string;
    to?: string;
    employeeId?: string;
    projectId?: string;
    customerId?: string;
    branchId?: string;
  }>;
}) {
  await requireRole(Role.ADMIN);
  const resolved = await searchParams;

  const data = await getAdminReportsData({
    range: resolved.range,
    from: resolved.from,
    to: resolved.to,
    employeeId: resolved.employeeId,
    projectId: resolved.projectId,
    customerId: resolved.customerId,
    branchId: resolved.branchId,
  });

  return <AdminReportsClient data={data} />;
}

export default function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    from?: string;
    to?: string;
    employeeId?: string;
    projectId?: string;
    customerId?: string;
    branchId?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          </div>
          <div className="h-80 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
