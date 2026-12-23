import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerSelectOptions } from "@/lib/customers";
import { getAssignableEmployees } from "@/lib/projects";
import { ProjectForm } from "@/components/admin/projects/ProjectForm";

export const metadata: Metadata = {
  title: "Create Project — Admin | ProjectFlow",
  description:
    "Create a new project under a customer and optional branch, and assign team members.",
};

async function CreateProjectContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ customerId?: string; branchId?: string }>;
}) {
  await requireRole(Role.ADMIN);
  const [params, employees, customers] = await Promise.all([
    searchParamsPromise,
    getAssignableEmployees(),
    getCustomerSelectOptions(),
  ]);

  const requestedCustomerId = params.customerId?.trim() ?? "";
  const validCustomer = customers.find((c) => c.id === requestedCustomerId);
  const validDefaultCustomerId = validCustomer ? validCustomer.id : "";

  const requestedBranchId = params.branchId?.trim() ?? "";
  const validDefaultBranchId =
    validCustomer &&
    validCustomer.branches.some((b) => b.id === requestedBranchId)
      ? requestedBranchId
      : "";

  return (
    <div className="mx-auto max-w-3xl">
      <ProjectForm
        mode="create"
        employees={employees}
        customers={customers}
        defaultCustomerId={validDefaultCustomerId}
        defaultBranchId={validDefaultBranchId}
      />
    </div>
  );
}

export default function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; branchId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <CreateProjectContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
