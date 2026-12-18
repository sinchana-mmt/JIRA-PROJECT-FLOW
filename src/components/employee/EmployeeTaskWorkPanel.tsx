"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TaskStatus } from "@prisma/client";
import { Play, Send, Loader2, CheckCircle2, Lock } from "lucide-react";
import { employeeUpdateTaskStatusAction } from "@/app/actions/tasks";

interface EmployeeTaskWorkPanelProps {
  taskId: string;
  status: TaskStatus;
  isAssignee: boolean;
}

/**
 * Permitted working actions for an employee on `/employee/tasks/[id]`.
 * Only allows starting work (TODO -> IN_PROGRESS) or submitting for review
 * (IN_PROGRESS -> IN_REVIEW). Priority, assignee, and deadline stay read-only.
 */
export function EmployeeTaskWorkPanel({
  taskId,
  status,
  isAssignee,
}: EmployeeTaskWorkPanelProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const triggerTransition = (nextStatus: TaskStatus, msg: string) => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await employeeUpdateTaskStatusAction(taskId, nextStatus);
      if (!res.success) {
        setError(res.error ?? "Unable to update task status.");
        return;
      }
      setFeedback(msg);
      router.refresh();
    });
  };

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3">
      <h3 className="text-base font-bold text-foreground">Work Actions</h3>

      {!isAssignee ? (
        <p className="text-xs text-muted-foreground">
          You have read-only project member access to this task because it is
          assigned to another team member.
        </p>
      ) : status === "TODO" ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Ready to begin? Move this task to{" "}
            <code className="font-mono font-semibold">IN_PROGRESS</code>.
          </p>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              triggerTransition("IN_PROGRESS", "Task moved to In Progress.")
            }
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
          <p className="text-xs text-muted-foreground">
            Finished working on this task? Submit it to your administrator for
            review.
          </p>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              triggerTransition("IN_REVIEW", "Task submitted for review.")
            }
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-primary/90 disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Submit for Review
          </button>
        </div>
      ) : status === "IN_REVIEW" ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-accent/45 bg-secondary p-3.5 text-xs text-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            This task is currently under administrator review. Only an
            administrator can approve it as Done or request changes.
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
        <p className="text-xs font-medium text-success">{feedback}</p>
      )}
    </section>
  );
}
