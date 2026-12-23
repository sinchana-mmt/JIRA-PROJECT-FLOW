"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import type { TaskPriority, TaskStatus } from "@prisma/client";
import {
  CheckSquare,
  FolderKanban,
  GitBranch,
  Calendar,
  Flag,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";
import type { TaskFormProjectOption } from "@/lib/tasks";
import {
  createTaskAction,
  updateTaskAction,
  type TaskFormState,
} from "@/app/actions/tasks";

interface TaskFormProps {
  mode: "create" | "edit";
  projects: TaskFormProjectOption[];
  defaultProjectId?: string;
  initialData?: {
    id: string;
    issueKey: string;
    title: string;
    description: string;
    projectId: string;
    branchId?: string;
    assigneeId: string;
    priority: TaskPriority;
    status: TaskStatus;
    startDate?: string;
    dueDate: string;
    progress?: number;
    syncProgressWithSubtasks?: boolean;
    labels: string;
  };
}

const INITIAL_STATE: TaskFormState = {};

const PRIORITY_OPTIONS: Array<{ value: TaskPriority; label: string }> = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "IN_REVIEW", label: "In Review" },
  { value: "DONE", label: "Done" },
];

/**
 * Create / Edit Task form enforcing project-member-only assignee selection.
 */
export function TaskForm({
  mode,
  projects,
  defaultProjectId,
  initialData,
}: TaskFormProps) {
  const isEdit = mode === "edit";
  const action = isEdit ? updateTaskAction : createTaskAction;
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  const initialProjectId =
    initialData?.projectId ?? defaultProjectId ?? projects[0]?.id ?? "";
  const initialProjObj = projects.find((p) => p.id === initialProjectId);

  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [selectedBranchId, setSelectedBranchId] = useState(
    initialData?.branchId ?? initialProjObj?.branchId ?? ""
  );
  const [selectedAssigneeId, setSelectedAssigneeId] = useState(
    initialData?.assigneeId ?? ""
  );

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const projectMembers = currentProject?.members ?? [];

  const branchOptions = useMemo(() => {
    const raw = currentProject?.customerBranches ?? [];
    const byId = new Map(raw.map((b) => [b.id, b]));
    return raw.map((b) => {
      const parent = b.parentBranchId ? byId.get(b.parentBranchId) : null;
      const baseName = parent ? `${parent.name} → ${b.name}` : b.name;
      return {
        id: b.id,
        label: `${b.branchCode} · ${baseName}${b.city ? ` (${b.city})` : ""}`,
      };
    });
  }, [currentProject]);

  const handleProjectChange = (nextProjectId: string) => {
    setSelectedProjectId(nextProjectId);
    const nextProject = projects.find((p) => p.id === nextProjectId);
    const stillMember = nextProject?.members.some(
      (m) => m.id === selectedAssigneeId
    );
    if (!stillMember) {
      setSelectedAssigneeId("");
    }
    const stillBranch = nextProject?.customerBranches.some(
      (b) => b.id === selectedBranchId
    );
    if (!stillBranch) {
      setSelectedBranchId(nextProject?.branchId ?? "");
    }
  };

  if (projects.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-white p-8 text-center shadow-xs">
        <FolderKanban
          className="mx-auto h-8 w-8 text-accent"
          aria-hidden="true"
        />
        <h2 className="mt-4 text-lg font-bold text-foreground">
          Create a Project First
        </h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Every task belongs to a project. Create a project and assign team
          members before creating tasks.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/admin/projects/new"
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs"
          >
            Create Project
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-foreground">
              {isEdit ? "Edit Task" : "Create New Task"}
            </h2>
            {isEdit && initialData && (
              <span className="rounded-md border border-accent/45 bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                {initialData.issueKey}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isEdit
              ? "Update task details, assignee, priority, status, or due date."
              : "Assign deliverables, set priority, and choose a deadline for a project team member."}
          </p>
        </div>

        <Link
          href={
            isEdit && initialData
              ? `/admin/tasks/${initialData.id}`
              : "/admin/tasks"
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </Link>
      </div>

      {state.error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <p>{state.error}</p>
        </div>
      )}

      {isEdit && state.success && state.message && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-success/35 bg-success/12 p-3.5 text-xs text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <p>{state.message}</p>
        </div>
      )}

      <form action={formAction} className="space-y-5" noValidate>
        {isEdit && initialData && (
          <>
            <input type="hidden" name="taskId" value={initialData.id} />
            <input type="hidden" name="startDate" value={initialData.startDate ?? ""} />
            <input type="hidden" name="progress" value={String(initialData.progress ?? 0)} />
            <input
              type="hidden"
              name="syncProgressWithSubtasks"
              value={initialData.syncProgressWithSubtasks ? "true" : "false"}
            />
          </>
        )}

        {/* Title */}
        <div>
          <label
            htmlFor="task-title"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Task Title
          </label>
          <div className="relative mt-1.5">
            <CheckSquare
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="task-title"
              name="title"
              type="text"
              required
              defaultValue={initialData?.title ?? ""}
              placeholder="Implement role-based API authorization guard"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.title?.[0] && (
            <p className="mt-1 text-xs text-destructive">{state.fieldErrors.title[0]}</p>
          )}
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="task-description"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Description
          </label>
          <textarea
            id="task-description"
            name="description"
            rows={4}
            defaultValue={initialData?.description ?? ""}
            placeholder="Describe acceptance criteria, requirements, and context..."
            className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
          {state.fieldErrors?.description?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.description[0]}
            </p>
          )}
        </div>

        {/* Project & Assignee */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-project"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Project
            </label>
            <div className="relative mt-1.5">
              <FolderKanban
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <select
                id="task-project"
                name="projectId"
                value={selectedProjectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.status})
                  </option>
                ))}
              </select>
            </div>
            {state.fieldErrors?.projectId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.projectId[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="task-assignee"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Assigned Employee{" "}
              <span className="text-muted-foreground/80">(Project members only)</span>
            </label>
            <div className="mt-1.5">
              <SearchableEmployeeSelect
                id="task-assignee"
                name="assigneeId"
                options={projectMembers}
                value={selectedAssigneeId}
                onChange={setSelectedAssigneeId}
                placeholder="Select or search employee..."
                emptyLabel="Unassigned"
              />
            </div>
            {projectMembers.length === 0 && currentProject && (
              <p className="mt-1 text-[11px] text-foreground">
                This project has no assigned members yet.{" "}
                <Link
                  href={`/admin/projects/${currentProject.id}`}
                  className="font-semibold underline"
                >
                  Add project members
                </Link>{" "}
                to assign tasks.
              </p>
            )}
            {state.fieldErrors?.assigneeId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.assigneeId[0]}
              </p>
            )}
          </div>
        </div>

        {/* Customer Branch / Sub-Branch (Optional) */}
        <div>
          <label
            htmlFor="task-branch"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Customer Branch / Sub-Branch{" "}
            <span className="font-normal text-muted-foreground/80">
              ({currentProject?.customerName ?? "No linked customer"} · Optional)
            </span>
          </label>
          <div className="relative mt-1.5">
            <GitBranch
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <select
              id="task-branch"
              name="branchId"
              value={selectedBranchId}
              disabled={branchOptions.length === 0}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:bg-background/60 disabled:text-muted-foreground"
            >
              <option value="">
                {branchOptions.length === 0
                  ? "No customer branches available for this project"
                  : "All / General Task"}
              </option>
              {branchOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>
          {state.fieldErrors?.branchId?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.branchId[0]}
            </p>
          )}
        </div>

        {/* Priority, Status, Due Date */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <label
              htmlFor="task-priority"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Priority
            </label>
            <div className="relative mt-1.5">
              <Flag
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <select
                id="task-priority"
                name="priority"
                defaultValue={initialData?.priority ?? "MEDIUM"}
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="task-status"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Status
            </label>
            <select
              id="task-status"
              name="status"
              defaultValue={initialData?.status ?? "TODO"}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-due-date"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Due Date
            </label>
            <div className="relative mt-1.5">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="task-due-date"
                name="dueDate"
                type="date"
                defaultValue={initialData?.dueDate ?? ""}
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.dueDate?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.dueDate[0]}
              </p>
            )}
          </div>
        </div>

        {isEdit && initialData && (
          <input type="hidden" name="labels" defaultValue={initialData.labels} />
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
          <Link
            href="/admin/tasks"
            className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground/85 hover:bg-background"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all hover:opacity-95 disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {isEdit ? "Saving..." : "Creating..."}
              </>
            ) : isEdit ? (
              "Save Changes"
            ) : (
              "Create Task"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
