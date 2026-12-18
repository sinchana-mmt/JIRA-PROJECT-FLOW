import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getTaskFormOptions } from "@/lib/tasks";
import { TaskForm } from "@/components/admin/tasks/TaskForm";

export const metadata: Metadata = {
  title: "Create Task — Admin | ProjectFlow",
  description: "Create and assign a new task within a project.",
};

async function CreateTaskContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ projectId?: string }>;
}) {
  await requireRole(Role.ADMIN);
  const [params, options] = await Promise.all([
    searchParamsPromise,
    getTaskFormOptions(),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <TaskForm
        mode="create"
        projects={options.projects}
        defaultProjectId={params.projectId}
      />
    </div>
  );
}

export default function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <CreateTaskContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
