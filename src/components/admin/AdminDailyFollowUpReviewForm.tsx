"use client";

import { useActionState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { FollowUpStatus } from "@prisma/client";
import {
  reviewDailyFollowUpAction,
  type DailyFollowUpActionState,
} from "@/app/actions/daily-followup";

const INITIAL_STATE: DailyFollowUpActionState = {};

export function AdminDailyFollowUpReviewForm({
  followUpId,
  currentStatus,
  currentAdminNote,
}: {
  followUpId: string;
  currentStatus: FollowUpStatus;
  currentAdminNote: string | null;
}) {
  const [state, formAction, isPending] = useActionState(
    reviewDailyFollowUpAction,
    INITIAL_STATE,
  );

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-2xl border border-border bg-white p-5 shadow-xs"
    >
      <input type="hidden" name="followUpId" value={followUpId} />

      <div>
        <h3 className="text-sm font-bold text-foreground">
          Admin Review &amp; Follow-up Status
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Update the status or respond directly to the employee. Saving sends an in-app notification to the employee.
        </p>
      </div>

      {state.error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/35 bg-destructive/12 px-3.5 py-2.5 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      {state.success && state.message && (
        <div className="flex items-start gap-2 rounded-xl border border-success/35 bg-success/12 px-3.5 py-2.5 text-xs text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="followup-review-status"
          className="mb-1.5 block text-xs font-semibold text-foreground/85"
        >
          Status
        </label>
        <select
          id="followup-review-status"
          name="status"
          defaultValue={currentStatus}
          className="w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
        >
          <option value={FollowUpStatus.SUBMITTED}>Submitted</option>
          <option value={FollowUpStatus.REVIEWED}>Reviewed</option>
          <option value={FollowUpStatus.FOLLOW_UP_NEEDED}>
            Follow-up Needed
          </option>
          <option value={FollowUpStatus.RESOLVED}>Resolved</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="followup-admin-note"
          className="mb-1.5 block text-xs font-semibold text-foreground/85"
        >
          Admin Response / Action Note
        </label>
        <textarea
          id="followup-admin-note"
          name="adminNote"
          rows={4}
          defaultValue={currentAdminNote ?? ""}
          placeholder="Provide guidance, unblock instructions, or feedback for the employee..."
          className="w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
      >
        {isPending ? "Saving Review..." : "Save Review & Notify Employee"}
      </button>
    </form>
  );
}
