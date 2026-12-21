"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TaskStatus } from "@prisma/client";
import {
  Play,
  Send,
  Loader2,
  CheckCircle2,
  Lock,
  Save,
} from "lucide-react";
import {
  employeeSubmitWorkUpdateAction,
  employeeUpdateTaskStatusAction,
} from "@/app/actions/tasks";
import { TaskStatusBadge } from "@/components/admin/tasks/TaskBadges";

interface EmployeeTaskWorkPanelProps {
  taskId: string;
  status: TaskStatus;
  progress?: number;
  syncProgressWithSubtasks?: boolean;
  isAssignee: boolean;
}

/**
 * Clean work actions panel for an employee on `/employee/tasks/[id]`:
 * - Status badge + single-action workflow (Start Work / Work Update + Submit for Review)
 * - No progress bars or percentage displays
 */
export function EmployeeTaskWorkPanel({
  taskId,
  status,
  isAssignee,
}: EmployeeTaskWorkPanelProps) {
  const router = useRouter();
  const [commentDraft, setCommentDraft] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleStartWork = () => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await employeeUpdateTaskStatusAction(taskId, "IN_PROGRESS");
      if (!res.success) {
        setError(res.error ?? "Unable to update task status.");
        return;
      }
      setFeedback("Task moved to In Progress.");
      router.refresh();
    });
  };

  const handleWorkSubmit = (submitForReview: boolean) => {
    setError(null);
    setFeedback(null);
    const trimmed = commentDraft.trim();

    startTransition(async () => {
      const res = await employeeSubmitWorkUpdateAction({
        taskId,
        comment: trimmed,
        submitForReview,
      });

      if (!res.success) {
        setError(res.error ?? "Unable to save task update.");
        return;
      }

      setCommentDraft("");
      setFeedback(
        res.message ??
          (submitForReview
            ? "Task submitted for review."
            : "Task update saved.")
      );
      router.refresh();
    });
  };

  const hasComment = commentDraft.trim().length > 0;

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-foreground">Work Actions</h3>
        <TaskStatusBadge status={status} />
      </div>

      {!isAssignee ? (
        <p className="text-xs text-muted-foreground">
          You have read-only project member access to this task because it is
          assigned to another team member.
        </p>
      ) : status === "TODO" ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Start work to post work updates and submit this task for review.
          </p>
          <button
            type="button"
            disabled={isPending}
            onClick={handleStartWork}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Start Work
          </button>
        </div>
      ) : status === "IN_PROGRESS" ? (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="employee-work-update"
              className="block text-xs font-semibold text-foreground"
            >
              Work Update / Comment
            </label>
            <textarea
              id="employee-work-update"
              rows={3}
              value={commentDraft}
              disabled={isPending}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder="Share task updates, notes, or what was completed for review..."
              className="mt-1.5 w-full resize-none rounded-xl border border-border bg-background/50 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending || !hasComment}
              onClick={() => handleWorkSubmit(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground transition hover:border-accent/60 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              )}
              Save Update
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => handleWorkSubmit(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95 disabled:opacity-60"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Submit for Review
            </button>
          </div>
        </div>
      ) : status === "IN_REVIEW" ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-accent/45 bg-secondary p-3.5 text-xs text-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <p>
            Submitted for administrator review. You can continue replying via
            the Comments icon if needed.
          </p>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-success/35 bg-success/12 p-3.5 text-xs text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>This task has been approved and completed.</p>
        </div>
      )}

      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      {feedback && (
        <p className="inline-flex items-center gap-1 text-xs font-medium text-success">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {feedback}
        </p>
      )}
    </section>
  );
}
