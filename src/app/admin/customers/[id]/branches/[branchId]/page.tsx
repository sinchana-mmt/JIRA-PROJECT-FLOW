import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerBranchById } from "@/lib/customers";
import { BranchDashboardView } from "@/components/customers/BranchDashboardView";

export const metadata: Metadata = {
  title: "Branch Details — Admin | ProjectFlow",
  description:
    "View branch location, contact info, projects, tasks, issues, bugs, and activity.",
};

async function BranchDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string; branchId: string }>;
}) {
  await requireRole(Role.ADMIN);
  const { id, branchId } = await paramsPromise;

  const detail = await getCustomerBranchById(branchId, id);
  if (!detail) {
    notFound();
  }

  return <BranchDashboardView detail={detail} mode="admin" />;
}

export default function AdminBranchDetailPage({
  params,
}: {
  params: Promise<{ id: string; branchId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-96 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <BranchDetailContent paramsPromise={params} />
    </Suspense>
  );
}
