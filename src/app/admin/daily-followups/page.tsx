import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getAdminDailyFollowUpsDashboard } from "@/lib/daily-followup";
import { AdminDailyFollowUpsClient } from "@/components/admin/AdminDailyFollowUpsClient";

export const metadata: Metadata = {
  title: "Daily Follow-ups — Admin | ProjectFlow",
};

async function AdminDailyFollowUpsContent({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    employeeId?: string;
    projectId?: string;
    status?: string;
    date?: string;
    blockers?: string;
    page?: string;
  }>;
}) {
  await requireRole(Role.ADMIN);
  const resolved = await searchParams;
  const page = Math.max(1, Number(resolved.page ?? "1") || 1);
  const blockersOnly = resolved.blockers === "1";

  const data = await getAdminDailyFollowUpsDashboard({
    q: resolved.q,
    employeeId: resolved.employeeId,
    projectId: resolved.projectId,
    status: resolved.status,
    date: resolved.date,
    blockersOnly,
    page,
    pageSize: 12,
  });

  return (
    <AdminDailyFollowUpsClient
      data={data}
      initialFilters={{
        q: resolved.q ?? "",
        employeeId: resolved.employeeId ?? "",
        projectId: resolved.projectId ?? "",
        status: resolved.status ?? "",
        date: resolved.date ?? "",
        blockersOnly,
      }}
    />
  );
}

export default function AdminDailyFollowUpsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    employeeId?: string;
    projectId?: string;
    status?: string;
    date?: string;
    blockers?: string;
    page?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          </div>
          <div className="h-80 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminDailyFollowUpsContent searchParams={searchParams} />
    </Suspense>
  );
}
