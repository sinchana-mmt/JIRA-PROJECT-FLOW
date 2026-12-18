"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ProjectStatus } from "@prisma/client";
import { Archive, Calendar, Loader2, CheckCircle2 } from "lucide-react";
import {
  archiveProjectAction,
  changeProjectStatusAction,
  updateProjectDeadlineAction,
  updateProjectProgressAction,
} from "@/app/actions/projects";

interface ProjectControlsPanelProps {
  projectId: string;
  currentStatus: ProjectStatus;
  currentProgress: number;
  currentDeadlineInput: string;
}

const STATUS_OPTIONS: Array<{ value: ProjectStatus; label: string }> = [
  { value: "PLANNING", label: "Planning" },
  { value: "ACTIVE", label: "Active" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ARCHIVED", label: "Archived" },
];

/**
 * Inline status switcher, progress updater (0-100%), deadline updater,
 * and archive control on `/admin/projects/[id]`.
 */
export function ProjectControlsPanel({
  projectId,
  currentStatus,
  currentProgress,
  currentDeadlineInput,
}: ProjectControlsPanelProps) {
  const router = useRouter();
  const [status, setStatus] = useState<ProjectStatus>(currentStatus);
  const [progressInput, setProgressInput] = useState<string>(String(currentProgress));
  const [deadline, setDeadline] = useState(currentDeadlineInput);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleStatusChange = (nextStatus: ProjectStatus) => {
    setStatus(nextStatus);
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await changeProjectStatusAction(projectId, nextStatus);
      if (!res.success) {
        setError(res.error ?? "Unable to update status.");
        setStatus(currentStatus);
        return;
      }
      setFeedback("Status updated.");
      router.refresh();
    });
  };

  const handleProgressSave = () => {
    const numeric = Number(progressInput);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100 || !Number.isInteger(numeric)) {
      setError("Progress must be a whole percentage between 0 and 100.");
      setFeedback(null);
      return;
    }
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await updateProjectProgressAction(projectId, numeric);
      if (!res.success) {
        setError(res.error ?? "Unable to update progress.");
        return;
      }
      setFeedback(`Progress saved (${numeric}%).`);
      router.refresh();
    });
  };

  const handleDeadlineUpdate = () => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await updateProjectDeadlineAction(projectId, deadline);
      if (!res.success) {
        setError(res.error ?? "Unable to update deadline.");
        return;
      }
      setFeedback("Deadline updated.");
      router.refresh();
    });
  };

  const handleArchive = () => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await archiveProjectAction(projectId);
      if (!res.success) {
        setError(res.error ?? "Unable to archive project.");
        return;
      }
      setStatus("ARCHIVED");
      setFeedback("Project archived.");
      router.refresh();
    });
  };

  const clampedPreview = Math.min(100, Math.max(0, Number(progressInput) || 0));

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
      <h3 className="text-base font-bold text-foreground">Project Controls</h3>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="quick-project-status"
            className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Status
          </label>
          <select
            id="quick-project-status"
            value={status}
            disabled={isPending}
            onChange={(e) =>
              handleStatusChange(e.target.value as ProjectStatus)
            }
            className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="quick-project-deadline"
            className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Update Deadline
          </label>
          <div className="mt-1.5 flex gap-2">
            <div className="relative flex-1">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="quick-project-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-border bg-white py-2 pr-2.5 pl-8 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={handleDeadlineUpdate}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 hover:bg-secondary disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Inline Editable Progress (0-100%) */}
      <div className="rounded-xl border border-border bg-background p-3.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="quick-project-progress"
            className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Project Progress (0–100%)
          </label>
          <span className="font-mono text-xs font-bold text-foreground">
            {clampedPreview}%
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${clampedPreview}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <input
            id="quick-project-progress"
            type="number"
            min={0}
            max={100}
            step={1}
            value={progressInput}
            onChange={(e) => setProgressInput(e.target.value)}
            className="w-24 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            disabled={isPending}
            onClick={handleProgressSave}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
          >
            Save Progress
          </button>
        </div>
      </div>

      {status !== "ARCHIVED" && (
        <div className="border-t border-border pt-3">
          <button
            type="button"
            disabled={isPending}
            onClick={handleArchive}
            className="inline-flex items-center gap-2 rounded-xl border border-warning/45 bg-warning/15 px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-warning/20 disabled:opacity-50"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Archive Project
          </button>
        </div>
      )}

      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
      {feedback && (
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {feedback}
        </p>
      )}
    </section>
  );
}
