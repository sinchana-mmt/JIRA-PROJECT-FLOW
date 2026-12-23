"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, Loader2, Save } from "lucide-react";
import type { IssueNotificationRules } from "@/lib/notifications";
import { updateIssueNotificationRulesAction } from "@/app/actions/issues";

interface IssueNotificationRulesPanelProps {
  initialRules: IssueNotificationRules;
}

/**
 * Admin configuration panel for Ticket & Bug notification recipient rules.
 */
export function IssueNotificationRulesPanel({
  initialRules,
}: IssueNotificationRulesPanelProps) {
  const router = useRouter();
  const [rules, setRules] = useState<IssueNotificationRules>(initialRules);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggle = (key: keyof IssueNotificationRules) => {
    setSaved(false);
    setError(null);
    setRules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = () => {
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const res = await updateIssueNotificationRulesAction(rules);
      if (!res.success) {
        setError(res.error ?? "Unable to save notification rules.");
        return;
      }
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-foreground">
            <Bell className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Department Ticket Notifications</span>
          </div>
          <label className="flex items-center gap-2 text-foreground/85 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.ticketNotifyAdmins}
              onChange={() => toggle("ticketNotifyAdmins")}
              className="h-4 w-4 rounded border-border text-accent"
            />
            Notify Active Administrators
          </label>
          <label className="flex items-center gap-2 text-foreground/85 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.ticketNotifyDepartment}
              onChange={() => toggle("ticketNotifyDepartment")}
              className="h-4 w-4 rounded border-border text-accent"
            />
            Notify Target Department Members
          </label>
          <label className="flex items-center gap-2 text-foreground/85 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.ticketNotifyProjectMembers}
              onChange={() => toggle("ticketNotifyProjectMembers")}
              className="h-4 w-4 rounded border-border text-accent"
            />
            Notify Linked Project Members
          </label>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-foreground">
            <Bell className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Project Bug Notifications</span>
          </div>
          <label className="flex items-center gap-2 text-foreground/85 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.bugNotifyAdmins}
              onChange={() => toggle("bugNotifyAdmins")}
              className="h-4 w-4 rounded border-border text-accent"
            />
            Notify Active Administrators
          </label>
          <label className="flex items-center gap-2 text-foreground/85 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.bugNotifyProjectMembers}
              onChange={() => toggle("bugNotifyProjectMembers")}
              className="h-4 w-4 rounded border-border text-accent"
            />
            Notify Project Members
          </label>
          <label className="flex items-center gap-2 text-foreground/85 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.bugNotifyDepartment}
              onChange={() => toggle("bugNotifyDepartment")}
              className="h-4 w-4 rounded border-border text-accent"
            />
            Notify Reporter&apos;s Department Members
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          {saved && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Issue notification recipient rules updated.
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={isPending}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Save Notification Rules
        </button>
      </div>
    </div>
  );
}
