import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerBranchById } from "@/lib/customers";
import { BranchDashboardView } from "@/components/customers/BranchDashboardView";

export const metadata: Metadata = {
  title: "Branch Details — Employee | ProjectFlow",
  description:
    "View permitted branch location, contact info, projects, tasks, and issues.",
};

async function EmployeeBranchDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string; branchId: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const { id, branchId } = await paramsPromise;

  const detail = await getCustomerBranchById(branchId, id, {
    id: employee.id,
    role: employee.role,
  });

  if (!detail) {
    notFound();
  }

  return <BranchDashboardView detail={detail} mode="employee" />;
}

export default function EmployeeBranchDetailPage({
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
      <EmployeeBranchDetailContent paramsPromise={params} />
    </Suspense>
  );
}
