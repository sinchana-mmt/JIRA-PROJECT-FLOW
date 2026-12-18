"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserX, UserCheck, Trash2, Link2, Copy, Check, Loader2 } from "lucide-react";
import {
  deleteEmployeeAction,
  toggleEmployeeStatusAction,
  regenerateEmployeeInviteAction,
} from "@/app/actions/employees";
import { ConfirmStatusModal } from "@/components/admin/employees/ConfirmStatusModal";
import { ConfirmDeleteModal } from "@/components/admin/employees/ConfirmDeleteModal";

interface EmployeeStatusActionProps {
  employeeId: string;
  employeeCode: string | null;
  employeeName: string;
  employeeEmail: string;
  isActive: boolean;
  hasPassword: boolean;
}

/**
 * Interactive deactivate/reactivate, safe delete, and invite-regeneration
 * controls on `/admin/employees/[id]`.
 */
export function EmployeeStatusAction({
  employeeId,
  employeeCode,
  employeeName,
  employeeEmail,
  isActive,
  hasPassword,
}: EmployeeStatusActionProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [invitePath, setInvitePath] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isInviting, startInviteTransition] = useTransition();

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      const res = await toggleEmployeeStatusAction(employeeId, !isActive);
      if (!res.success) {
        setError(res.error ?? "Unable to update status.");
        return;
      }
      setModalOpen(false);
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    setDeleteError(null);
    startTransition(async () => {
      const res = await deleteEmployeeAction(employeeId);
      if (!res.success) {
        setDeleteError(res.error ?? "Unable to delete employee.");
        return;
      }
      setDeleteOpen(false);
      router.push("/admin/employees");
      router.refresh();
    });
  };

  const handleRegenerateInvite = () => {
    setError(null);
    startInviteTransition(async () => {
      const res = await regenerateEmployeeInviteAction(employeeId);
      if (!res.success || !res.invitePath) {
        setError(res.error ?? "Unable to generate invitation link.");
        return;
      }
      setInvitePath(res.invitePath);
      router.refresh();
    });
  };

  const fullInviteUrl =
    invitePath && typeof window !== "undefined"
      ? `${window.location.origin}${invitePath}`
      : invitePath ?? "";

  const handleCopy = async () => {
    if (!fullInviteUrl) return;
    try {
      await navigator.clipboard.writeText(fullInviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {!hasPassword && (
          <button
            type="button"
            onClick={handleRegenerateInvite}
            disabled={isInviting}
            className="inline-flex items-center gap-2 rounded-xl border border-accent/45 bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-accent/20 disabled:opacity-60"
          >
            {isInviting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Link2 className="h-4 w-4" aria-hidden="true" />
            )}
            Generate New Invite Link
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setError(null);
            setModalOpen(true);
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
            isActive
              ? "border-warning/45 bg-warning/15 text-foreground hover:bg-warning/25"
              : "border-success/35 bg-success/12 text-success hover:bg-success/15"
          }`}
        >
          {isActive ? (
            <>
              <UserX className="h-4 w-4" aria-hidden="true" />
              Deactivate Employee
            </>
          ) : (
            <>
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Reactivate Employee
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/12 px-3.5 py-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/20"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete Employee
        </button>
      </div>

      {error && !modalOpen && (
        <p className="text-xs font-medium text-destructive">{error}</p>
      )}

      {invitePath && (
        <div className="rounded-xl border border-accent/45 bg-secondary p-3.5">
          <p className="text-xs font-semibold text-foreground">
            Fresh One-Time Invite Link Ready
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <code className="flex-1 overflow-x-auto rounded-lg border border-accent/45 bg-white px-2.5 py-1.5 font-mono text-xs text-foreground">
              {fullInviteUrl}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <ConfirmStatusModal
        open={modalOpen}
        employeeName={employeeName}
        employeeEmail={employeeEmail}
        nextActive={!isActive}
        isPending={isPending}
        error={error}
        onCancel={() => setModalOpen(false)}
        onConfirm={handleConfirm}
      />

      <ConfirmDeleteModal
        open={deleteOpen}
        employeeName={employeeName}
        employeeCode={employeeCode}
        employeeEmail={employeeEmail}
        isPending={isPending}
        error={deleteError}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
