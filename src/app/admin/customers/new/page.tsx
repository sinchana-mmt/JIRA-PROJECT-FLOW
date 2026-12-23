import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { CustomerForm } from "@/components/admin/customers/CustomerForm";

export const metadata: Metadata = {
  title: "Add Customer — Admin | ProjectFlow",
  description: "Register a new customer organization.",
};

async function NewCustomerContent() {
  await requireRole(Role.ADMIN);

  return (
    <div className="mx-auto max-w-6xl">
      <CustomerForm mode="create" />
    </div>
  );
}

export default function NewCustomerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <NewCustomerContent />
    </Suspense>
  );
}
