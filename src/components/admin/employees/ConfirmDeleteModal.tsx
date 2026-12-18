"use client";

import { useEffect } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";

interface ConfirmDeleteModalProps {
  open: boolean;
  employeeName: string;
  employeeCode: string | null;
  employeeEmail: string;
  isPending: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation dialog for safely deleting an employee account.
 * Clearly identifies the target employee and explains how historical records are preserved.
 */
export function ConfirmDeleteModal({
  open,
  employeeName,
  employeeCode,
  employeeEmail,
  isPending,
  error,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        onCancel();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, isPending, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-employee-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
        onClick={isPending ? undefined : onCancel}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          aria-label="Close dialog"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground/80 hover:bg-secondary hover:text-muted-foreground disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/12 text-destructive">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>

        <h3
          id="delete-employee-modal-title"
          className="mt-4 text-lg font-bold text-foreground"
        >
          Delete Employee Account?
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          You are about to delete{" "}
          <span className="font-semibold text-foreground">{employeeName}</span>
          {employeeCode ? (
            <>
              {" "}
              (<span className="font-mono text-xs">{employeeCode}</span>)
            </>
          ) : null}{" "}
          — <span className="font-medium text-foreground">{employeeEmail}</span>.
        </p>

        <div className="mt-3 rounded-xl border border-border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
          Login access will be permanently revoked and active project/open task
          assignments will be safely released. Completed tasks, comments,
          attachments, and activity logs are preserved if historical records
          exist.
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-destructive/35 bg-destructive/12 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-destructive px-4 py-2 text-xs font-semibold text-white hover:bg-destructive/90 disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete Employee
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
