import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerById } from "@/lib/customers";
import { CustomerDashboardView } from "@/components/customers/CustomerDashboardView";

export const metadata: Metadata = {
  title: "Customer Overview — Employee | ProjectFlow",
  description:
    "View permitted customer details, office branches, assigned projects, tasks, and issues.",
};

async function EmployeeCustomerDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const { id } = await paramsPromise;

  const detail = await getCustomerById(id, {
    id: employee.id,
    role: employee.role,
  });

  if (!detail) {
    notFound();
  }

  return <CustomerDashboardView detail={detail} mode="employee" />;
}

export default function EmployeeCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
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
      <EmployeeCustomerDetailContent paramsPromise={params} />
    </Suspense>
  );
}
