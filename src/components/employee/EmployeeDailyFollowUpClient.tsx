"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  FilePlus2,
  Paperclip,
  Send,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Role } from "@prisma/client";
import {
  createDailyFollowUpAction,
  type DailyFollowUpActionState,
} from "@/app/actions/daily-followup";
import { AttachmentsSection } from "@/components/collaboration/AttachmentsSection";
import { FollowUpStatusBadge } from "@/components/daily-followup/FollowUpStatusBadge";
import type {
  DailyFollowUpListItem,
  EmployeeFollowUpProjectOption,
  EmployeeFollowUpTaskOption,
} from "@/lib/daily-followup";
import type { StorageStatus } from "@/lib/storage";
import { formatMinutesToDuration } from "@/lib/validations/daily-followup";

interface EmployeeDailyFollowUpClientProps {
  employee: {
    id: string;
    name: string | null;
    email: string;
  };
  todayIso: string;
  allowBackdatedFollowups: boolean;
  projects: EmployeeFollowUpProjectOption[];
  tasks: EmployeeFollowUpTaskOption[];
  entries: DailyFollowUpListItem[];
  storageStatus: StorageStatus;
  initialEntryId?: string | null;
}

const INITIAL_STATE: DailyFollowUpActionState = {};

export function EmployeeDailyFollowUpClient({
  employee,
  todayIso,
  allowBackdatedFollowups,
  projects,
  tasks,
  entries,
  storageStatus,
  initialEntryId,
}: EmployeeDailyFollowUpClientProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [state, setState] = useState<DailyFollowUpActionState>(INITIAL_STATE);
  const [isPending, setIsPending] = useState(false);

  const [selectedProjectId, setSelectedProjectId] = useState(
    projects[0]?.id ?? "",
  );
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(
    initialEntryId ?? entries[0]?.id ?? null,
  );

  const projectTasks = useMemo(
    () => tasks.filter((t) => t.projectId === selectedProjectId),
    [tasks, selectedProjectId],
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const formData = new FormData(formEl);

    setIsPending(true);
    setUploadError(null);
    setUploadStatus(null);

    try {
      const result = await createDailyFollowUpAction({}, formData);
      setState(result);

      if (!result.success || !result.entryId) {
        return;
      }

      const createdId = result.entryId;
      setExpandedEntryId(createdId);
      formEl.reset();
      setSelectedTaskId("");

      const filesToUpload = [...queuedFiles];
      setQueuedFiles([]);

      if (filesToUpload.length > 0) {
        if (!storageStatus.configured) {
          setUploadError(
            storageStatus.message ??
              "Entry saved, but attachments skipped because storage is not configured.",
          );
        } else {
          setUploadStatus(`Uploading ${filesToUpload.length} attachment(s)...`);
          const failures: string[] = [];

          for (const file of filesToUpload) {
            const fd = new FormData();
            fd.append("targetType", "followup");
            fd.append("targetId", createdId);
            fd.append("file", file);

            try {
              const res = await fetch("/api/attachments/upload", {
                method: "POST",
                body: fd,
              });
              if (!res.ok) {
                const payload = (await res.json().catch(() => ({}))) as {
                  error?: string;
                };
                failures.push(
                  `${file.name}: ${payload.error ?? "Upload failed"}`,
                );
              }
            } catch {
              failures.push(`${file.name}: Network error during upload`);
            }
          }

          setUploadStatus(null);
          if (failures.length > 0) {
            setUploadError(failures.join(" | "));
          }
        }
      }

      router.refresh();
    } catch {
      setState({
        error: "Network error while submitting your daily follow-up.",
      });
    } finally {
      setIsPending(false);
    }
  }

  function handleQueueFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setQueuedFiles((prev) => [...prev, ...Array.from(fileList)]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-8">
      {/* Submission Form Card */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-accent">
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold text-foreground">
                Daily Follow-up &amp; Work Documentation
              </h2>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Document today&apos;s completed work, active tasks, blockers, issues, and next-day plans directly for admin review.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground/85">
            <Calendar className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Today: {todayIso}
          </span>
        </div>

        {projects.length === 0 ? (
          <div className="mt-6 rounded-xl border border-warning/45 bg-warning/15 p-4 text-xs text-foreground">
            You do not have any assigned projects yet. Once an administrator assigns you to a project, you can submit daily work documentation here.
          </div>
        ) : (
          <form ref={formRef} onSubmit={handleSubmit} className="mt-6 space-y-6">
            {state.error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 px-4 py-3 text-xs font-medium text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{state.error}</span>
              </div>
            )}

            {state.success && state.message && (
              <div className="flex items-start gap-2.5 rounded-xl border border-success/35 bg-success/12 px-4 py-3 text-xs font-medium text-success">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{state.message}</span>
              </div>
            )}

            {uploadStatus && (
              <div className="rounded-xl border border-accent/45 bg-secondary px-4 py-3 text-xs font-medium text-foreground">
                {uploadStatus}
              </div>
            )}

            {uploadError && (
              <div className="rounded-xl border border-warning/45 bg-warning/15 px-4 py-3 text-xs font-medium text-foreground">
                Attachment notice: {uploadError}
              </div>
            )}

            {/* Row 1: Date & Employee Name */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="entryDate"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  1. Date <span className="text-destructive">*</span>
                </label>
                <input
                  id="entryDate"
                  name="entryDate"
                  type="date"
                  required
                  defaultValue={todayIso}
                  max={todayIso}
                  min={allowBackdatedFollowups ? undefined : todayIso}
                  readOnly={!allowBackdatedFollowups}
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none read-only:bg-background"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {allowBackdatedFollowups
                    ? "Backdated reporting is enabled by admin. Future dates are blocked."
                    : "Locked to today's date (backdated entries require admin permission)."}
                </p>
                {state.fieldErrors?.entryDate?.[0] && (
                  <p className="mt-1 text-xs text-destructive">
                    {state.fieldErrors.entryDate[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="employeeDisplay"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  2. Employee Name
                </label>
                <div className="relative">
                  <UserCheck
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-accent"
                    aria-hidden="true"
                  />
                  <input
                    id="employeeDisplay"
                    type="text"
                    readOnly
                    value={`${employee.name ?? "Employee"} (${employee.email})`}
                    className="w-full cursor-not-allowed rounded-xl border border-border bg-background py-2.5 pr-3.5 pl-10 text-sm font-medium text-foreground/85"
                  />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Verified automatically from your signed-in account.
                </p>
              </div>
            </div>

            {/* Row 2: Project & Related Task / New Issue */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="projectId"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  3. Project <span className="text-destructive">*</span>
                </label>
                <select
                  id="projectId"
                  name="projectId"
                  required
                  value={selectedProjectId}
                  onChange={(e) => {
                    setSelectedProjectId(e.target.value);
                    setSelectedTaskId("");
                  }}
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
                {state.fieldErrors?.projectId?.[0] && (
                  <p className="mt-1 text-xs text-destructive">
                    {state.fieldErrors.projectId[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="taskId"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  4. Related Task / Issue ID{" "}
                  <span className="font-normal text-muted-foreground/80">(Optional)</span>
                </label>
                <select
                  id="taskId"
                  name="taskId"
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                >
                  <option value="">No specific task selected</option>
                  {projectTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.issueKey} — {task.title}
                    </option>
                  ))}
                  <option value="__new_issue__">
                    + Report a new unlisted issue
                  </option>
                </select>
                {selectedTaskId === "__new_issue__" && (
                  <div className="mt-2">
                    <input
                      type="text"
                      name="reportedIssue"
                      maxLength={200}
                      placeholder="Describe the new issue title or reference (e.g. API timeout on staging)"
                      className="w-full rounded-xl border border-warning/60 bg-warning/15 px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none"
                    />
                  </div>
                )}
                {selectedTaskId !== "__new_issue__" && (
                  <input
                    type="text"
                    name="reportedIssue"
                    maxLength={200}
                    placeholder="Optional: mention a related new issue not yet tracked"
                    className="mt-2 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
                  />
                )}
              </div>
            </div>

            {/* 5. Today's Work Completed */}
            <div>
              <label
                htmlFor="workCompleted"
                className="mb-1.5 block text-xs font-semibold text-foreground/85"
              >
                5. Today&apos;s Work Completed <span className="text-destructive">*</span>
              </label>
              <textarea
                id="workCompleted"
                name="workCompleted"
                required
                rows={4}
                placeholder="Summarize deliverables, PRs, fixes, tests, or milestones completed today..."
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
              />
              {state.fieldErrors?.workCompleted?.[0] && (
                <p className="mt-1 text-xs text-destructive">
                  {state.fieldErrors.workCompleted[0]}
                </p>
              )}
            </div>

            {/* 6. Work In Progress & 10. Tomorrow's Plan */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label
                  htmlFor="workInProgress"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  6. Work In Progress
                </label>
                <textarea
                  id="workInProgress"
                  name="workInProgress"
                  rows={3}
                  placeholder="Ongoing tasks you are actively developing or testing..."
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="tomorrowsPlan"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  10. Tomorrow&apos;s Plan
                </label>
                <textarea
                  id="tomorrowsPlan"
                  name="tomorrowsPlan"
                  rows={3}
                  placeholder="Key objectives planned for the next working day..."
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                />
              </div>
            </div>

            {/* 7. Issues / Problems Faced & 8. Blockers */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <label
                  htmlFor="issuesFaced"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  7. Issues / Problems Faced
                </label>
                <textarea
                  id="issuesFaced"
                  name="issuesFaced"
                  rows={3}
                  placeholder="Technical bugs, environment problems, or unexpected project difficulties..."
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="blockers"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  8. Blockers
                </label>
                <textarea
                  id="blockers"
                  name="blockers"
                  rows={3}
                  placeholder="Dependencies, missing access, or approvals stopping progress..."
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                />
              </div>
            </div>

            {/* 9. Follow-up Required & 11. Time Spent */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <label
                  htmlFor="followUpRequired"
                  className="mb-1.5 block text-xs font-semibold text-foreground/85"
                >
                  9. Follow-up Required
                </label>
                <textarea
                  id="followUpRequired"
                  name="followUpRequired"
                  rows={2}
                  placeholder="Actions requiring review, decision, or assistance from an admin or teammate..."
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-foreground/85">
                  11. Time Spent{" "}
                  <span className="font-normal text-muted-foreground/80">(Optional)</span>
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="hoursSpent"
                      className="mb-1 block text-[11px] text-muted-foreground"
                    >
                      Hours (0–24)
                    </label>
                    <input
                      id="hoursSpent"
                      name="hoursSpent"
                      type="number"
                      min={0}
                      max={24}
                      defaultValue={0}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="minutesSpent"
                      className="mb-1 block text-[11px] text-muted-foreground"
                    >
                      Minutes (0–59)
                    </label>
                    <input
                      id="minutesSpent"
                      name="minutesSpent"
                      type="number"
                      min={0}
                      max={59}
                      defaultValue={0}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 12. Attachments (queued & uploaded seamlessly on submit) */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-foreground/85">
                12. Attachments{" "}
                <span className="font-normal text-muted-foreground/80">
                  (Screenshots, PDFs, docs, logs up to {storageStatus.maxUploadMb} MB)
                </span>
              </span>
              {!storageStatus.configured ? (
                <div className="rounded-xl border border-warning/45 bg-warning/15 px-3.5 py-2.5 text-xs text-foreground">
                  {storageStatus.message ??
                    "Attachment storage is not configured in environment variables."}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Paperclip className="h-4 w-4 text-accent" aria-hidden="true" />
                      <span>
                        Select screenshots or documents to attach with this follow-up.
                      </span>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      onChange={(e) => handleQueueFiles(e.target.files)}
                      className="hidden"
                      id="followup-queue-files"
                    />
                    <label
                      htmlFor="followup-queue-files"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground/85 hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Files
                    </label>
                  </div>

                  {queuedFiles.length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                      {queuedFiles.map((file, idx) => (
                        <li
                          key={`${file.name}-${idx}`}
                          className="flex items-center justify-between rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                        >
                          <span className="truncate font-medium text-foreground/85">
                            {file.name}{" "}
                            <span className="text-muted-foreground/80">
                              ({Math.max(1, Math.round(file.size / 1024))} KB)
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQueuedFiles((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            aria-label={`Remove ${file.name}`}
                            className="ml-2 text-muted-foreground/80 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* 13. Additional Notes */}
            <div>
              <label
                htmlFor="additionalNotes"
                className="mb-1.5 block text-xs font-semibold text-foreground/85"
              >
                13. Additional Notes
              </label>
              <textarea
                id="additionalNotes"
                name="additionalNotes"
                rows={2}
                placeholder="Any extra context, links, or notes for the admin team..."
                className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border pt-5">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {isPending ? "Submitting Follow-up..." : "Submit Daily Follow-up"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Previous Submissions & Attachments History */}
      <section className="rounded-2xl border border-border bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-foreground">
              My Daily Follow-up History
            </h3>
            <p className="text-xs text-muted-foreground">
              Review past submissions, admin feedback, and upload supporting files.
            </p>
          </div>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground/85">
            {entries.length} entr{entries.length === 1 ? "y" : "ies"}
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-muted-foreground">
            No daily follow-up submissions yet. Complete the form above to log today&apos;s work.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {entries.map((entry) => {
              const isOpen = expandedEntryId === entry.id;
              return (
                <div key={entry.id} className="p-5 sm:px-6">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedEntryId((prev) =>
                        prev === entry.id ? null : entry.id,
                      )
                    }
                    className="flex w-full flex-col gap-2 text-left sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-bold text-foreground">
                          {entry.entryDate}
                        </span>
                        <span className="text-sm font-semibold text-foreground">
                          {entry.project.name}
                        </span>
                        {entry.task && (
                          <span className="rounded bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
                            {entry.task.issueKey}
                          </span>
                        )}
                        {entry.reportedIssue && (
                          <span className="rounded bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-foreground">
                            New Issue: {entry.reportedIssue}
                          </span>
                        )}
                        <FollowUpStatusBadge status={entry.status} />
                      </div>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {entry.workCompleted}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                      {entry.blockers && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/12 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Blocker
                        </span>
                      )}
                      {entry.timeSpentMinutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatMinutesToDuration(entry.timeSpentMinutes)}
                        </span>
                      )}
                      {entry.attachments.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                          {entry.attachments.length}
                        </span>
                      )}
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground/80" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground/80" aria-hidden="true" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-4 space-y-4 border-t border-border pt-4">
                      {entry.adminNote && (
                        <div className="rounded-xl border border-accent/45 bg-secondary p-3.5 text-xs text-foreground">
                          <p className="font-semibold text-foreground">
                            Admin Response
                            {entry.reviewedBy
                              ? ` (${entry.reviewedBy.name ?? entry.reviewedBy.email})`
                              : ""}
                            :
                          </p>
                          <p className="mt-1 whitespace-pre-line">{entry.adminNote}</p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                        <div className="rounded-xl bg-background p-3.5">
                          <p className="font-semibold text-foreground/85">
                            Work Completed
                          </p>
                          <p className="mt-1 whitespace-pre-line text-muted-foreground">
                            {entry.workCompleted}
                          </p>
                        </div>
                        {entry.workInProgress && (
                          <div className="rounded-xl bg-background p-3.5">
                            <p className="font-semibold text-foreground/85">
                              Work In Progress
                            </p>
                            <p className="mt-1 whitespace-pre-line text-muted-foreground">
                              {entry.workInProgress}
                            </p>
                          </div>
                        )}
                        {entry.issuesFaced && (
                          <div className="rounded-xl bg-warning/15 p-3.5">
                            <p className="font-semibold text-foreground">
                              Issues / Problems Faced
                            </p>
                            <p className="mt-1 whitespace-pre-line text-foreground">
                              {entry.issuesFaced}
                            </p>
                          </div>
                        )}
                        {entry.blockers && (
                          <div className="rounded-xl bg-destructive/12 p-3.5">
                            <p className="font-semibold text-destructive">Blockers</p>
                            <p className="mt-1 whitespace-pre-line text-destructive">
                              {entry.blockers}
                            </p>
                          </div>
                        )}
                        {entry.followUpRequired && (
                          <div className="rounded-xl bg-secondary p-3.5">
                            <p className="font-semibold text-foreground">
                              Follow-up Required
                            </p>
                            <p className="mt-1 whitespace-pre-line text-foreground">
                              {entry.followUpRequired}
                            </p>
                          </div>
                        )}
                        {entry.tomorrowsPlan && (
                          <div className="rounded-xl bg-background p-3.5">
                            <p className="font-semibold text-foreground/85">
                              Tomorrow&apos;s Plan
                            </p>
                            <p className="mt-1 whitespace-pre-line text-muted-foreground">
                              {entry.tomorrowsPlan}
                            </p>
                          </div>
                        )}
                        {entry.additionalNotes && (
                          <div className="rounded-xl bg-background p-3.5 sm:col-span-2">
                            <p className="font-semibold text-foreground/85">
                              Additional Notes
                            </p>
                            <p className="mt-1 whitespace-pre-line text-muted-foreground">
                              {entry.additionalNotes}
                            </p>
                          </div>
                        )}
                      </div>

                      <AttachmentsSection
                        targetType="followup"
                        targetId={entry.id}
                        currentUserId={employee.id}
                        currentUserRole={Role.EMPLOYEE}
                        attachments={entry.attachments}
                        storageStatus={storageStatus}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
