"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";

interface ConfirmStatusModalProps {
  open: boolean;
  employeeName: string;
  employeeEmail: string;
  nextActive: boolean;
  isPending: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation dialog for activating or deactivating an employee account.
 */
export function ConfirmStatusModal({
  open,
  employeeName,
  employeeEmail,
  nextActive,
  isPending,
  error,
  onCancel,
  onConfirm,
}: ConfirmStatusModalProps) {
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

  const isDeactivating = !nextActive;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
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

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            isDeactivating
              ? "bg-destructive/12 text-destructive"
              : "bg-success/12 text-success"
          }`}
        >
          {isDeactivating ? (
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          )}
        </div>

        <h3
          id="status-modal-title"
          className="mt-4 text-lg font-bold text-foreground"
        >
          {isDeactivating ? "Deactivate Employee?" : "Reactivate Employee?"}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {isDeactivating ? (
            <>
              Deactivating{" "}
              <span className="font-semibold text-foreground">
                {employeeName}
              </span>{" "}
              ({employeeEmail}) immediately blocks sign-in while preserving all
              project and task history.
            </>
          ) : (
            <>
              Reactivating{" "}
              <span className="font-semibold text-foreground">
                {employeeName}
              </span>{" "}
              ({employeeEmail}) restores their access to the employee workspace.
            </>
          )}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-destructive/35 bg-destructive/12 p-3 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-foreground/85 transition-colors hover:bg-background disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors disabled:opacity-60 ${
              isDeactivating
                ? "bg-destructive hover:bg-destructive/90"
                : "bg-success hover:bg-success/90"
            }`}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Updating...
              </>
            ) : isDeactivating ? (
              "Confirm Deactivation"
            ) : (
              "Confirm Reactivation"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
