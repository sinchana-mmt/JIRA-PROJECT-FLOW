"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TaskStatus } from "@prisma/client";
import { Check, Loader2 } from "lucide-react";
import { employeeUpdateTaskStatusAction } from "@/app/actions/tasks";

interface EmployeeTaskQuickCheckboxProps {
  taskId: string;
  taskTitle: string;
  status: TaskStatus;
  onSuccess?: (nextStatus: TaskStatus) => void;
  onError?: (message: string) => void;
}

/**
 * Quick status checkbox for employee-assigned tasks:
 * - TODO / IN_PROGRESS -> checks and submits for review (IN_REVIEW)
 * - IN_REVIEW -> unchecks back to IN_PROGRESS
 * - DONE -> locked checked state (approved by Admin)
 */
export function EmployeeTaskQuickCheckbox({
  taskId,
  taskTitle,
  status,
  onSuccess,
  onError,
}: EmployeeTaskQuickCheckboxProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isDone = status === "DONE";
  const isInReview = status === "IN_REVIEW";
  const isChecked = isDone || isInReview;

  const handleToggle = () => {
    if (isDone || isPending) return;
    const nextStatus: TaskStatus = isInReview ? "IN_PROGRESS" : "IN_REVIEW";

    startTransition(async () => {
      const res = await employeeUpdateTaskStatusAction(taskId, nextStatus);
      if (!res.success) {
        onError?.(res.error ?? "Unable to update task status.");
        return;
      }
      onSuccess?.(nextStatus);
      router.refresh();
    });
  };

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      disabled={isDone || isPending}
      onClick={handleToggle}
      title={
        isDone
          ? "Completed (approved by Admin)"
          : isInReview
            ? "Submitted for review — click to move back to In Progress"
            : "Mark complete & submit for review"
      }
      aria-label={
        isDone
          ? `${taskTitle} is completed`
          : isInReview
            ? `Move ${taskTitle} back to In Progress`
            : `Submit ${taskTitle} for review`
      }
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed ${
        isDone
          ? "border-success bg-success text-white opacity-85"
          : isInReview
            ? "border-accent bg-accent text-white hover:opacity-90"
            : "border-border bg-white hover:border-accent"
      }`}
    >
      {isPending ? (
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
      ) : isChecked ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : null}
    </button>
  );
}
