import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getAssignableEmployees } from "@/lib/projects";
import { ProjectForm } from "@/components/admin/projects/ProjectForm";

export const metadata: Metadata = {
  title: "Create Project — Admin | ProjectFlow",
  description: "Create a new project and assign team members.",
};

async function CreateProjectContent() {
  await requireRole(Role.ADMIN);
  const employees = await getAssignableEmployees();

  return (
    <div className="mx-auto max-w-3xl">
      <ProjectForm mode="create" employees={employees} />
    </div>
  );
}

export default function NewProjectPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <CreateProjectContent />
    </Suspense>
  );
}
