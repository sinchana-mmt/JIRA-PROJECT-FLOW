import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getAssignableEmployees, getProjectById } from "@/lib/projects";
import { ProjectForm } from "@/components/admin/projects/ProjectForm";

export const metadata: Metadata = {
  title: "Edit Project — Admin | ProjectFlow",
  description: "Edit project metadata, dates, status, and members.",
};

function toDateInputValue(date: Date | null): string {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

async function EditProjectContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;

  const [detail, employees] = await Promise.all([
    getProjectById(id, { id: admin.id, role: admin.role }),
    getAssignableEmployees(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <ProjectForm
        mode="edit"
        employees={employees}
        initialData={{
          id: detail.project.id,
          name: detail.project.name,
          description: detail.project.description ?? "",
          startDate: toDateInputValue(detail.project.startDate),
          deadline: toDateInputValue(detail.project.deadline),
          status: detail.project.status,
          progress: detail.project.progress,
          memberIds: detail.project.members.map((m) => m.id),
        }}
      />
    </div>
  );
}

export default function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EditProjectContent paramsPromise={params} />
    </Suspense>
  );
}
