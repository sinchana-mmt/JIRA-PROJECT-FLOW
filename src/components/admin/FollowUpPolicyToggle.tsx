"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2 } from "lucide-react";
import { updateFollowUpSettingsAction } from "@/app/actions/daily-followup";

export function FollowUpPolicyToggle({
  initialAllowBackdated,
}: {
  initialAllowBackdated: boolean;
}) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(initialAllowBackdated);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

  function handleToggle() {
    const nextValue = !allowed;
    setAllowed(nextValue);
    setFeedback(null);

    startTransition(async () => {
      const res = await updateFollowUpSettingsAction(nextValue);
      if (res.success) {
        setFeedback(
          nextValue
            ? "Backdated daily follow-ups are now enabled for employees."
            : "Employees are now restricted to submitting today's date only.",
        );
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-accent">
          <CalendarClock className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">
            Allow Backdated Daily Follow-up Entries
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            When disabled, employees can document only today&apos;s date. When enabled, employees may select earlier dates (future dates remain blocked).
          </p>
          {feedback && (
            <p className="mt-1.5 text-xs font-medium text-foreground">
              {feedback}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={allowed}
        disabled={isPending}
        onClick={handleToggle}
        className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
          allowed
            ? "bg-primary text-white hover:bg-primary/90"
            : "border border-border bg-white text-foreground/85 hover:bg-secondary"
        }`}
      >
        {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        <span>{allowed ? "Enabled (Earlier Dates Allowed)" : "Disabled (Today Only)"}</span>
      </button>
    </div>
  );
}
