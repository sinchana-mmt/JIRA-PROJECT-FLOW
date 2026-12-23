import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerById } from "@/lib/customers";
import { CustomerForm } from "@/components/admin/customers/CustomerForm";
import { CustomerBranchesPanel } from "@/components/admin/customers/CustomerBranchesPanel";

export const metadata: Metadata = {
  title: "Edit Customer — Admin | ProjectFlow",
  description: "Edit customer details, branches, sub-branches, and status.",
};

async function EditCustomerContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;

  const detail = await getCustomerById(id);
  if (!detail) {
    notFound();
  }

  const { customer: c, branches } = detail;

  return (
    <div className="mx-auto max-w-6xl grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-7">
        <CustomerForm
          mode="edit"
          initialData={{
            id: c.id,
            customerCode: c.customerCode,
            name: c.name,
            contactPerson: c.contactPerson,
            email: c.email,
            phone: c.phone ?? "",
            industry: c.industry ?? "",
            address: c.address ?? "",
            website: c.website ?? "",
            notes: c.notes ?? "",
            status: c.status,
          }}
        />
      </div>

      <div className="lg:col-span-5">
        <CustomerBranchesPanel
          customerId={c.id}
          customerName={c.name}
          branches={branches}
        />
      </div>
    </div>
  );
}

export default function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EditCustomerContent paramsPromise={params} />
    </Suspense>
  );
}
