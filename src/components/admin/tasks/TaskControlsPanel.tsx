"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TaskPriority, TaskStatus } from "@prisma/client";
import {
  Calendar,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Loader2,
  AlertTriangle,
  X,
} from "lucide-react";
import {
  changeTaskDeadlineAction,
  changeTaskPriorityAction,
  changeTaskStatusAction,
  deleteTaskAction,
  reassignTaskAction,
  reviewTaskAction,
  type TaskFormState,
} from "@/app/actions/tasks";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";

interface TaskControlsPanelProps {
  taskId: string;
  issueKey: string;
  title: string;
  currentStatus: TaskStatus;
  currentPriority: TaskPriority;
  currentAssigneeId: string;
  currentDueDateInput: string;
  projectMembers: Array<{
    id: string;
    name: string | null;
    email: string;
  }>;
}

const REVIEW_INITIAL: TaskFormState = {};

/**
 * Inline admin controls on `/admin/tasks/[id]` for reassigning, changing priority/deadline/status,
 * reviewing IN_REVIEW submissions, and safely deleting tasks.
 */
export function TaskControlsPanel({
  taskId,
  issueKey,
  title,
  currentStatus,
  currentPriority,
  currentAssigneeId,
  currentDueDateInput,
  projectMembers,
}: TaskControlsPanelProps) {
  const router = useRouter();
  const [assigneeId, setAssigneeId] = useState(currentAssigneeId);
  const [priority, setPriority] = useState<TaskPriority>(currentPriority);
  const [status, setStatus] = useState<TaskStatus>(currentStatus);
  const [dueDate, setDueDate] = useState(currentDueDateInput);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [reviewState, reviewFormAction, isReviewPending] = useActionState(
    reviewTaskAction,
    REVIEW_INITIAL
  );

  const runMutation = (
    fn: () => Promise<{ success: boolean; error?: string }>,
    successMsg: string
  ) => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.success) {
        setError(res.error ?? "Unable to update task.");
        return;
      }
      setFeedback(successMsg);
      router.refresh();
    });
  };

  const handleDeleteConfirm = () => {
    setError(null);
    startTransition(async () => {
      const res = await deleteTaskAction(taskId);
      if (!res.success) {
        setError(res.error ?? "Unable to delete task.");
        return;
      }
      router.push("/admin/tasks");
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {/* Review Card when task is IN_REVIEW */}
      {currentStatus === "IN_REVIEW" && (
        <section className="rounded-2xl border border-accent/45 bg-secondary p-5 shadow-xs">
          <h3 className="text-sm font-bold text-foreground">
            Submission Pending Review
          </h3>
          <p className="mt-1 text-xs text-foreground">
            Approve this task to mark it as <code className="font-mono">DONE</code>,
            or return it to <code className="font-mono">IN_PROGRESS</code> with
            change notes.
          </p>

          <form action={reviewFormAction} className="mt-4 space-y-3">
            <input type="hidden" name="taskId" value={taskId} />
            <textarea
              name="reviewNote"
              rows={2}
              placeholder="Optional review feedback for the assigned employee..."
              className="w-full rounded-xl border border-accent/45 bg-white px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none"
            />
            {reviewState.error && (
              <p className="text-xs text-destructive">{reviewState.error}</p>
            )}
            {reviewState.success && reviewState.message && (
              <p className="text-xs font-medium text-success">
                {reviewState.message}
              </p>
            )}
            <div className="flex flex-wrap gap-2.5">
              <button
                type="submit"
                name="decision"
                value="approve"
                disabled={isReviewPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-success px-4 py-2 text-xs font-semibold text-white hover:bg-success/90 disabled:opacity-60"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Approve &amp; Mark Done
              </button>
              <button
                type="submit"
                name="decision"
                value="request_changes"
                disabled={isReviewPending}
                className="inline-flex items-center gap-1.5 rounded-xl border border-warning/60 bg-warning/15 px-4 py-2 text-xs font-semibold text-foreground hover:bg-warning/20 disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Request Changes
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Quick Admin Controls */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
        <h3 className="text-base font-bold text-foreground">Task Controls</h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="ctrl-assignee"
              className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Assignee (Project Members)
            </label>
            <div className="mt-1.5">
              <SearchableEmployeeSelect
                id="ctrl-assignee"
                options={projectMembers}
                value={assigneeId}
                disabled={isPending}
                onChange={(next) => {
                  setAssigneeId(next);
                  runMutation(
                    () => reassignTaskAction(taskId, next || null),
                    "Assignee updated."
                  );
                }}
                placeholder="Search assignee..."
                emptyLabel="Unassigned"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ctrl-priority"
              className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Priority
            </label>
            <select
              id="ctrl-priority"
              value={priority}
              disabled={isPending}
              onChange={(e) => {
                const next = e.target.value as TaskPriority;
                setPriority(next);
                runMutation(
                  () => changeTaskPriorityAction(taskId, next),
                  "Priority updated."
                );
              }}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="ctrl-status"
              className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Status
            </label>
            <select
              id="ctrl-status"
              value={status}
              disabled={isPending}
              onChange={(e) => {
                const next = e.target.value as TaskStatus;
                setStatus(next);
                runMutation(
                  () => changeTaskStatusAction(taskId, next),
                  "Status updated."
                );
              }}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="DONE">Done</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="ctrl-deadline"
              className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Deadline
            </label>
            <div className="mt-1.5 flex gap-2">
              <div className="relative flex-1">
                <Calendar
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/80"
                  aria-hidden="true"
                />
                <input
                  id="ctrl-deadline"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-border bg-white py-2 pr-2.5 pl-8 text-xs text-foreground focus:border-accent focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  runMutation(
                    () => changeTaskDeadlineAction(taskId, dueDate),
                    "Deadline updated."
                  )
                }
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 hover:bg-secondary disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <div>
            {error && !confirmDeleteOpen && (
              <p className="text-xs font-medium text-destructive">{error}</p>
            )}
            {feedback && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {feedback}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setError(null);
              setConfirmDeleteOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/35 bg-destructive/12 px-3.5 py-2 text-xs font-semibold text-destructive hover:bg-destructive/15 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete Task
          </button>
        </div>
      </section>

      {/* Delete Confirmation Modal */}
      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={isPending ? undefined : () => setConfirmDeleteOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(false)}
              disabled={isPending}
              aria-label="Close dialog"
              className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground/80 hover:bg-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/12 text-destructive">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">
              Delete {issueKey}?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Confirm deletion of{" "}
              <span className="font-semibold text-foreground">{title}</span>.
              Submitted or completed tasks are protected from deletion.
            </p>
            {error && (
              <p className="mt-3 rounded-lg bg-destructive/12 p-2.5 text-xs text-destructive">
                {error}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                disabled={isPending}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground/85 hover:bg-background"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white hover:bg-destructive/90 disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Deleting...
                  </>
                ) : (
                  "Confirm Delete"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
