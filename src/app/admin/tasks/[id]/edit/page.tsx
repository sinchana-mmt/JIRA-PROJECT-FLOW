import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getTaskById, getTaskFormOptions } from "@/lib/tasks";
import { TaskForm } from "@/components/admin/tasks/TaskForm";

export const metadata: Metadata = {
  title: "Edit Task — Admin | ProjectFlow",
  description: "Edit task title, description, assignee, priority, and due date.",
};

function toDateInputValue(date: Date | null): string {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

async function EditTaskContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;

  const [detail, options] = await Promise.all([
    getTaskById(id, { id: admin.id, role: admin.role }),
    getTaskFormOptions(),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <TaskForm
        mode="edit"
        projects={options.projects}
        initialData={{
          id: detail.task.id,
          issueKey: detail.task.issueKey,
          title: detail.task.title,
          description: detail.task.description ?? "",
          projectId: detail.task.project.id,
          branchId: detail.task.branch?.id ?? "",
          assigneeId: detail.task.assignee?.id ?? "",
          priority: detail.task.priority,
          status: detail.task.status,
          startDate: toDateInputValue(detail.task.startDate),
          dueDate: toDateInputValue(detail.task.dueDate),
          progress: detail.task.progress,
          syncProgressWithSubtasks: detail.task.syncProgressWithSubtasks,
          labels: detail.task.labels.join(", "),
        }}
      />
    </div>
  );
}

export default function EditTaskPage({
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
      <EditTaskContent paramsPromise={params} />
    </Suspense>
  );
}
