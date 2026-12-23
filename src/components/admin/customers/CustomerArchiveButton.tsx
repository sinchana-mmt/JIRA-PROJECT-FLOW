"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CustomerStatus } from "@prisma/client";
import { Archive, RotateCcw, Loader2 } from "lucide-react";
import {
  archiveCustomerAction,
  reactivateCustomerAction,
} from "@/app/actions/customers";

interface CustomerArchiveButtonProps {
  customerId: string;
  customerName: string;
  status: CustomerStatus;
}

export function CustomerArchiveButton({
  customerId,
  customerName,
  status,
}: CustomerArchiveButtonProps) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleArchive = () => {
    setError(null);
    startTransition(async () => {
      const res = await archiveCustomerAction(customerId);
      if (!res.success) {
        setError(res.error ?? "Unable to archive customer.");
        return;
      }
      setConfirmOpen(false);
      router.refresh();
    });
  };

  const handleReactivate = () => {
    setError(null);
    startTransition(async () => {
      const res = await reactivateCustomerAction(customerId);
      if (!res.success) {
        setError(res.error ?? "Unable to reactivate customer.");
        return;
      }
      router.refresh();
    });
  };

  if (status === "INACTIVE") {
    return (
      <div className="inline-flex flex-col items-end gap-1">
        <button
          type="button"
          disabled={isPending}
          onClick={handleReactivate}
          className="inline-flex items-center gap-1.5 rounded-xl border border-success/40 bg-success/12 px-3.5 py-2 text-xs font-semibold text-success transition hover:bg-success/20 disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Reactivate
        </button>
        {error && <p className="text-[11px] text-destructive">{error}</p>}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-warning/45 bg-warning/15 px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-warning/25"
      >
        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
        Archive
      </button>

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-customer-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-[1px]"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="archive-customer-title"
              className="text-base font-bold text-foreground"
            >
              Archive {customerName}?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Archiving sets this customer to{" "}
              <span className="font-semibold text-foreground">INACTIVE</span>{" "}
              so it cannot be chosen for new projects. All historical
              associated projects remain completely intact.
            </p>

            {error && (
              <p className="mt-3 text-xs text-destructive">{error}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground hover:bg-background"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleArchive}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                {isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                Archive Customer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        status === "ACTIVE"
          ? "border-success/35 bg-success/12 text-success"
          : "border-border bg-secondary text-muted-foreground"
      }`}
    >
      {status === "ACTIVE" ? "Active" : "Inactive"}
    </span>
  );
}

export function CreateProjectForCustomerLink({
  customerId,
}: {
  customerId: string;
}) {
  return (
    <Link
      href={`/admin/projects/new?customerId=${encodeURIComponent(customerId)}`}
      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
    >
      + Create Project for This Customer
    </Link>
  );
}
