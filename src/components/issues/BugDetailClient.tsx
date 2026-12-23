"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { IssuePriority, IssueStatus, Role } from "@prisma/client";
import {
  AlertCircle,
  ArrowLeft,
  Bug,
  CheckCircle2,
  FolderKanban,
  Loader2,
  Lock,
  MessageSquare,
  Pencil,
  Play,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  addBugCommentAction,
  assignBugMemberAction,
  assignBugReviewerAction,
  changeBugPriorityAction,
  changeBugStatusAction,
  reviewBugDecisionAction,
  submitBugForReviewAction,
  updateBugAction,
  updateBugProgressAction,
  type BugActionState,
} from "@/app/actions/bugs";
import type { BugDetailResult } from "@/lib/bugs";
import type { StorageStatus } from "@/lib/storage";
import { BUG_PRIORITY_OPTIONS } from "@/lib/validations/bug";
import { UserAvatar } from "@/components/UserAvatar";
import { AttachmentsSection } from "@/components/collaboration/AttachmentsSection";
import { ActivityHistoryDropdown } from "@/components/shared/ActivityHistoryDropdown";
import {
  BugStatusBadge,
  IssuePriorityBadge,
} from "@/components/issues/IssueBadges";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";

interface BugDetailClientProps {
  role: Role;
  currentUserId: string;
  detail: BugDetailResult;
  storageStatus: StorageStatus;
}

function formatDateTime(date: Date | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

export function BugDetailClient({
  role,
  currentUserId,
  detail,
  storageStatus,
}: BugDetailClientProps) {
  const router = useRouter();
  const isAdmin = role === "ADMIN";
  const basePath = isAdmin ? "/admin/issues" : "/employee/issues";
  const baseTaskPath = isAdmin ? "/admin/tasks" : "/employee/tasks";
  const baseProjectPath = isAdmin ? "/admin/projects" : "/employee/projects";

  const { bug, notes, activities, attachments, reviewerOptions, permissions } =
    detail;

  const [editing, setEditing] = useState(false);
  const [editAssigneeId, setEditAssigneeId] = useState(bug.assignedTo?.id ?? "");
  const [editProgress, setEditProgress] = useState(bug.progress);

  const [quickProgressDraft, setQuickProgressDraft] = useState<number | null>(
    null
  );
  const quickProgress = quickProgressDraft ?? bug.progress;
  const [assigneeId, setAssigneeId] = useState(bug.assignedTo?.id ?? "");
  const [reviewerId, setReviewerId] = useState(bug.reviewer?.id ?? "");
  const [priority, setPriority] = useState<IssuePriority>(bug.priority);

  const [submitReviewerId, setSubmitReviewerId] = useState(
    bug.reviewer?.id ?? ""
  );
  const [submissionNote, setSubmissionNote] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [adminOverride, setAdminOverride] = useState(false);
  const [noteContent, setNoteContent] = useState("");

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const [editState, editFormAction, isSavingEdit] = useActionState(
    async (prev: BugActionState, fd: FormData) => {
      const res = await updateBugAction(prev, fd);
      if (res.success) {
        setEditing(false);
        router.refresh();
      }
      return res;
    },
    {}
  );

  const [submitReviewState, submitReviewFormAction, isSubmittingReview] =
    useActionState(async (prev: BugActionState, fd: FormData) => {
      const res = await submitBugForReviewAction(prev, fd);
      if (res.success) {
        setSubmissionNote("");
        router.refresh();
      }
      return res;
    }, {});

  const [decisionState, decisionFormAction, isDeciding] = useActionState(
    async (prev: BugActionState, fd: FormData) => {
      const res = await reviewBugDecisionAction(prev, fd);
      if (res.success) {
        setReviewComment("");
        setAdminOverride(false);
        router.refresh();
      }
      return res;
    },
    {}
  );

  const [noteState, noteFormAction, isAddingNote] = useActionState(
    async (prev: BugActionState, fd: FormData) => {
      const res = await addBugCommentAction(prev, fd);
      if (res.success) {
        setNoteContent("");
        router.refresh();
      }
      return res;
    },
    {}
  );

  const runAction = (
    fn: () => Promise<{ success: boolean; error?: string }>,
    okMsg: string
  ) => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.success) {
        setError(res.error ?? "Unable to update bug.");
        return;
      }
      setFeedback(okMsg);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`${basePath}?view=bugs`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Bugs
        </Link>

        {permissions.canEdit && (
          <button
            type="button"
            onClick={() =>
              setEditing((prev) => {
                const next = !prev;
                if (next) {
                  setEditAssigneeId(bug.assignedTo?.id ?? "");
                  setEditProgress(bug.progress);
                }
                return next;
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-secondary"
          >
            {editing ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel Edit
              </>
            ) : (
              <>
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Bug
              </>
            )}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Main Content */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md border border-accent/45 bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
                <Bug className="h-3 w-3 text-accent" aria-hidden="true" />
                {bug.bugKey}
              </span>
              <IssuePriorityBadge priority={bug.priority} />
              <BugStatusBadge
                status={bug.status}
                reviewDecision={bug.reviewDecision}
              />
            </div>

            {editing ? (
              <form action={editFormAction} className="mt-5 space-y-4 border-t border-border pt-4">
                <input type="hidden" name="bugId" value={bug.id} />
                <input type="hidden" name="assignedToId" value={editAssigneeId} />

                <div>
                  <label
                    htmlFor="edit-bug-title"
                    className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Bug Title
                  </label>
                  <input
                    id="edit-bug-title"
                    name="title"
                    type="text"
                    required
                    defaultValue={bug.title}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-bug-desc"
                    className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Description
                  </label>
                  <textarea
                    id="edit-bug-desc"
                    name="description"
                    rows={3}
                    required
                    defaultValue={bug.description}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="edit-bug-task"
                      className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Linked Story / Task
                    </label>
                    <select
                      id="edit-bug-task"
                      name="taskId"
                      defaultValue={bug.task?.id ?? ""}
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                    >
                      <option value="">None</option>
                      {bug.project.tasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.issueKey} — {t.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Assigned Member
                    </label>
                    <div className="mt-1">
                      <SearchableEmployeeSelect
                        id="edit-bug-assignee"
                        options={bug.project.members}
                        value={editAssigneeId}
                        onChange={setEditAssigneeId}
                        placeholder="Search member..."
                        emptyLabel="Unassigned"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-bug-priority"
                      className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Priority
                    </label>
                    <select
                      id="edit-bug-priority"
                      name="priority"
                      defaultValue={bug.priority}
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                    >
                      {BUG_PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="edit-bug-progress"
                      className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Progress (%)
                    </label>
                    <input
                      id="edit-bug-progress"
                      name="progress"
                      type="number"
                      min={0}
                      max={100}
                      value={editProgress}
                      onChange={(e) =>
                        setEditProgress(
                          Math.max(0, Math.min(100, Number(e.target.value) || 0))
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 font-mono text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="edit-bug-repro"
                    className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Reproduction Steps
                  </label>
                  <textarea
                    id="edit-bug-repro"
                    name="reproductionSteps"
                    rows={3}
                    defaultValue={bug.reproductionSteps ?? ""}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="edit-bug-expected"
                      className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Expected Result
                    </label>
                    <textarea
                      id="edit-bug-expected"
                      name="expectedResult"
                      rows={3}
                      defaultValue={bug.expectedResult ?? ""}
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-bug-actual"
                      className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      Actual Result
                    </label>
                    <textarea
                      id="edit-bug-actual"
                      name="actualResult"
                      rows={3}
                      defaultValue={bug.actualResult ?? ""}
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                {editState.error && (
                  <p className="text-xs font-medium text-destructive">
                    {editState.error}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground/85"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {isSavingEdit && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    )}
                    Save Bug Changes
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
                  {bug.title}
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {bug.description}
                </p>

                {/* Bug Progress Bar + Editable 0-100% */}
                <div className="mt-5 rounded-xl border border-border bg-background/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                      Fix Progress
                    </span>
                    <span className="font-mono text-base font-extrabold text-foreground">
                      {bug.progress}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-border/60 bg-white"
                    role="progressbar"
                    aria-label="Bug fix progress"
                    aria-valuenow={bug.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${bug.progress}%` }}
                    />
                  </div>
                  {permissions.canEdit && (
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <input
                        type="range"
                        aria-label="Bug progress slider"
                        min={0}
                        max={100}
                        value={quickProgress}
                        disabled={isMutating}
                        onChange={(e) =>
                          setQuickProgressDraft(Number(e.target.value))
                        }
                        className="w-36 accent-primary sm:w-44"
                      />
                      <input
                        type="number"
                        aria-label="Bug progress percentage"
                        min={0}
                        max={100}
                        value={quickProgress}
                        disabled={isMutating}
                        onChange={(e) =>
                          setQuickProgressDraft(
                            Math.max(
                              0,
                              Math.min(100, Number(e.target.value) || 0)
                            )
                          )
                        }
                        className="w-16 rounded-lg border border-border bg-white px-2 py-1 text-center font-mono text-xs font-semibold text-foreground"
                      />
                      <button
                        type="button"
                        disabled={isMutating || quickProgress === bug.progress}
                        onClick={() =>
                          runAction(async () => {
                            const res = await updateBugProgressAction(
                              bug.id,
                              quickProgress
                            );
                            if (res.success) {
                              setQuickProgressDraft(null);
                            }
                            return res;
                          }, "Bug progress updated.")
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                      >
                        <Save className="h-3 w-3" aria-hidden="true" />
                        Save Progress
                      </button>
                    </div>
                  )}
                </div>

                {/* Reproduction / Expected / Actual */}
                {(bug.reproductionSteps ||
                  bug.expectedResult ||
                  bug.actualResult) && (
                  <div className="mt-5 space-y-3 border-t border-border pt-4">
                    {bug.reproductionSteps && (
                      <div className="rounded-xl border border-border bg-background p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-foreground">
                          Reproduction Steps
                        </p>
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-foreground/85">
                          {bug.reproductionSteps}
                        </p>
                      </div>
                    )}

                    {(bug.expectedResult || bug.actualResult) && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-success/35 bg-success/8 p-3.5">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-success">
                            Expected Result
                          </p>
                          <p className="mt-1.5 whitespace-pre-wrap text-xs text-foreground/85">
                            {bug.expectedResult ?? "Not specified."}
                          </p>
                        </div>
                        <div className="rounded-xl border border-destructive/35 bg-destructive/8 p-3.5">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-destructive">
                            Actual Result
                          </p>
                          <p className="mt-1.5 whitespace-pre-wrap text-xs text-foreground/85">
                            {bug.actualResult ?? "Not specified."}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

          {/* Latest Peer Review Decision Summary */}
          {(bug.submittedBy || bug.reviewedBy || bug.reviewComment) && (
            <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
                <h3 className="text-sm font-bold text-foreground">
                  Peer Review Summary
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-background p-3">
                  <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                    Fix Submitted By
                  </p>
                  <p className="mt-1 font-semibold text-foreground">
                    {bug.submittedBy
                      ? bug.submittedBy.name ?? bug.submittedBy.email
                      : "Not submitted yet"}
                  </p>
                  {bug.submittedForReviewAt && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatDateTime(bug.submittedForReviewAt)}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-background p-3">
                  <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                    Latest Review Decision
                  </p>
                  <p className="mt-1 font-semibold text-foreground">
                    {bug.reviewDecision
                      ? bug.reviewDecision === "APPROVED"
                        ? "Approved (Verified)"
                        : "Changes Requested"
                      : "Pending Review"}
                    {bug.reviewedBy &&
                      ` · by ${bug.reviewedBy.name ?? bug.reviewedBy.email}`}
                  </p>
                  {bug.reviewedAt && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatDateTime(bug.reviewedAt)}
                    </p>
                  )}
                </div>
              </div>

              {bug.reviewComment && (
                <div className="rounded-xl border border-accent/35 bg-secondary p-3.5 text-xs">
                  <p className="font-semibold text-foreground">Review Notes</p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground/85">
                    {bug.reviewComment}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Bug Discussion Comments (Immutable) */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare
                  className="h-4.5 w-4.5 text-accent"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-foreground">
                  Bug Comments ({notes.length})
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Preserved history
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {notes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                  No comments yet. Share reproduction notes, investigation findings,
                  or fix context with your project team.
                </p>
              ) : (
                notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-xl border border-border bg-background p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <UserAvatar
                          name={note.author.name}
                          email={note.author.email}
                          image={note.author.image}
                          size="sm"
                        />
                        <div>
                          <p className="text-xs font-semibold text-foreground">
                            {note.author.name ?? note.author.email}
                            <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {note.author.role === "ADMIN" ? "Admin" : "Member"}
                            </span>
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {formatDateTime(note.createdAt)}
                          </p>
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                      {note.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            {permissions.canEdit && (
              <form action={noteFormAction} className="mt-4 space-y-2.5 border-t border-border pt-4">
                <input type="hidden" name="bugId" value={bug.id} />
                <textarea
                  name="content"
                  rows={3}
                  required
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write a comment or investigation update..."
                  className="w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none"
                />
                {noteState.error && (
                  <p className="text-xs text-destructive">{noteState.error}</p>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isAddingNote || !noteContent.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {isAddingNote ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Post Comment
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Bug Attachments */}
          <AttachmentsSection
            targetType="issue"
            targetId={bug.id}
            currentUserId={currentUserId}
            currentUserRole={role}
            attachments={attachments}
            storageStatus={storageStatus}
          />
        </div>

        {/* Right Column: Metadata, Collaborative Controls & Peer Review */}
        <div className="space-y-6 lg:col-span-5">
          {/* Bug Info Card */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3 text-xs">
            <h3 className="text-base font-bold text-foreground">Bug Details</h3>

            {bug.customer && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-muted-foreground">Customer</span>
                <Link
                  href={`${isAdmin ? "/admin" : "/employee"}/customers/${bug.customer.id}`}
                  className="font-semibold text-foreground hover:text-accent hover:underline"
                >
                  {bug.customer.customerCode} · {bug.customer.name}
                </Link>
              </div>
            )}

            {bug.branch && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-muted-foreground">Branch</span>
                {bug.customer ? (
                  <Link
                    href={`${isAdmin ? "/admin" : "/employee"}/customers/${bug.customer.id}/branches/${bug.branch.id}`}
                    className="font-semibold text-foreground hover:text-accent hover:underline"
                  >
                    {bug.branch.branchCode} · {bug.branch.name}
                    {bug.branch.city ? ` (${bug.branch.city})` : ""}
                  </Link>
                ) : (
                  <span className="font-semibold text-foreground">
                    {bug.branch.branchCode} · {bug.branch.name}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                Project
              </span>
              <Link
                href={`${baseProjectPath}/${bug.project.id}`}
                className="font-semibold text-accent hover:underline"
              >
                {bug.project.name}
              </Link>
            </div>

            {bug.task && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-muted-foreground">Linked Story / Task</span>
                <Link
                  href={`${baseTaskPath}/${bug.task.id}`}
                  className="font-semibold text-foreground hover:text-accent hover:underline"
                >
                  {bug.task.issueKey} · {bug.task.title}
                </Link>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Reported By</span>
              <span className="font-semibold text-foreground">
                {bug.reportedBy.name ?? bug.reportedBy.email}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Reported On</span>
              <span className="text-foreground/85">
                {formatDateTime(bug.createdAt)}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Project Members</span>
              <span className="font-semibold text-foreground">
                {bug.project.members.length} authorized
              </span>
            </div>
          </section>

          {/* Collaborative Assignment & Priority Controls */}
          {permissions.canEdit && (
            <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
              <h3 className="text-base font-bold text-foreground">
                Collaborative Assignment &amp; Triage
              </h3>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Assigned Member (Project Members)
                </label>
                <div className="mt-1.5">
                  <SearchableEmployeeSelect
                    id="bug-ctrl-assignee"
                    options={bug.project.members}
                    value={assigneeId}
                    disabled={isMutating}
                    onChange={(next) => {
                      setAssigneeId(next);
                      runAction(
                        () => assignBugMemberAction(bug.id, next || null),
                        "Assigned project member updated."
                      );
                    }}
                    placeholder="Select project member..."
                    emptyLabel="Unassigned"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Selected Reviewer (Project Member / Admin)
                </label>
                <div className="mt-1.5">
                  <SearchableEmployeeSelect
                    id="bug-ctrl-reviewer"
                    options={reviewerOptions}
                    value={reviewerId}
                    disabled={isMutating}
                    onChange={(next) => {
                      setReviewerId(next);
                      runAction(
                        () => assignBugReviewerAction(bug.id, next || null),
                        "Reviewer updated."
                      );
                    }}
                    placeholder="Select reviewer..."
                    emptyLabel="No Reviewer Selected"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="bug-ctrl-priority"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Priority
                  </label>
                  <select
                    id="bug-ctrl-priority"
                    value={priority}
                    disabled={isMutating}
                    onChange={(e) => {
                      const next = e.target.value as IssuePriority;
                      setPriority(next);
                      runAction(
                        () => changeBugPriorityAction(bug.id, next),
                        "Priority updated."
                      );
                    }}
                    className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    {BUG_PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="bug-ctrl-status"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Status
                  </label>
                  <select
                    id="bug-ctrl-status"
                    value={bug.status}
                    disabled={isMutating}
                    onChange={(e) => {
                      const next = e.target.value as IssueStatus;
                      runAction(
                        () => changeBugStatusAction(bug.id, next),
                        `Status changed to ${next}.`
                      );
                    }}
                    className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="READY_FOR_REVIEW">Ready for Review</option>
                    <option value="CHANGES_REQUESTED">Changes Requested</option>
                    <option value="VERIFIED">Verified</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </div>
              </div>

              {error && <p className="text-xs font-medium text-destructive">{error}</p>}
              {feedback && (
                <p className="inline-flex items-center gap-1 text-xs font-medium text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {feedback}
                </p>
              )}
            </section>
          )}

          {/* Bug Review Workflow Card */}
          {permissions.canEdit && (
            <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
              <h3 className="text-base font-bold text-foreground">
                Bug Workflow &amp; Peer Review
              </h3>

              {/* OPEN / CHANGES_REQUESTED -> Start Working (IN_PROGRESS) */}
              {(bug.status === "OPEN" || bug.status === "CHANGES_REQUESTED") && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() =>
                    runAction(
                      () => changeBugStatusAction(bug.id, "IN_PROGRESS"),
                      "Bug moved to In Progress."
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Start Working on Fix
                </button>
              )}

              {/* Submit Fix for Peer Review (OPEN / IN_PROGRESS / CHANGES_REQUESTED) */}
              {(bug.status === "OPEN" ||
                bug.status === "IN_PROGRESS" ||
                bug.status === "CHANGES_REQUESTED") && (
                <form
                  action={submitReviewFormAction}
                  className="space-y-3 rounded-xl border border-border bg-background p-4"
                >
                  <input type="hidden" name="bugId" value={bug.id} />
                  <input
                    type="hidden"
                    name="reviewerId"
                    value={submitReviewerId}
                  />
                  <p className="text-xs font-bold text-foreground">
                    Submit Fix for Peer Review
                  </p>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-muted-foreground">
                      Reviewer (Project Member)
                    </label>
                    <div className="mt-1">
                      <SearchableEmployeeSelect
                        id="submit-bug-reviewer"
                        options={reviewerOptions}
                        value={submitReviewerId}
                        onChange={setSubmitReviewerId}
                        placeholder="Choose reviewer..."
                        emptyLabel="Any project member / Admin"
                      />
                    </div>
                  </div>
                  <textarea
                    name="submissionNote"
                    rows={2}
                    value={submissionNote}
                    onChange={(e) => setSubmissionNote(e.target.value)}
                    placeholder="Summary of the fix and how to verify..."
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground"
                  />
                  {submitReviewState.error && (
                    <p className="text-xs text-destructive">
                      {submitReviewState.error}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={isSubmittingReview}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-foreground hover:opacity-90 disabled:opacity-60"
                  >
                    {isSubmittingReview ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Submit for Review
                  </button>
                </form>
              )}

              {/* Peer Review Decision (when READY_FOR_REVIEW) */}
              {bug.status === "READY_FOR_REVIEW" && (
                <form
                  action={decisionFormAction}
                  className="space-y-3 rounded-xl border border-accent/45 bg-secondary p-4"
                >
                  <input type="hidden" name="bugId" value={bug.id} />
                  <p className="text-xs font-bold text-foreground">
                    Peer Verification Required
                  </p>
                  {bug.submittedBy && (
                    <p className="text-[11px] text-muted-foreground">
                      Submitted by{" "}
                      <span className="font-semibold text-foreground">
                        {bug.submittedBy.name ?? bug.submittedBy.email}
                      </span>{" "}
                      on {formatDateTime(bug.submittedForReviewAt)}
                    </p>
                  )}

                  {permissions.isSelfSubmission && !permissions.isAdmin && (
                    <div className="flex items-start gap-2 rounded-lg border border-warning/45 bg-warning/15 p-2.5 text-[11px] text-foreground">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        You submitted this fix, so another project member or an
                        Admin must approve it.
                      </span>
                    </div>
                  )}

                  {permissions.canApproveWithOverride && (
                    <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-warning/45 bg-white p-2.5 text-[11px] text-foreground">
                      <input
                        type="checkbox"
                        name="adminOverrideSelfApprove"
                        checked={adminOverride}
                        onChange={(e) => setAdminOverride(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 rounded border-border text-accent"
                      />
                      <span>
                        <strong>Explicit Admin Override:</strong> I submitted
                        this fix and confirm approving it as Administrator.
                      </span>
                    </label>
                  )}

                  <textarea
                    name="reviewComment"
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Review verification notes (required when requesting changes)..."
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground"
                  />

                  {decisionState.error && (
                    <p className="text-xs font-medium text-destructive">
                      {decisionState.error}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      name="decision"
                      value="approve"
                      disabled={
                        isDeciding ||
                        (!permissions.canApproveDirectly &&
                          !(permissions.canApproveWithOverride && adminOverride))
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-success px-3 py-2 text-xs font-semibold text-white hover:bg-success/90 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Approve &amp; Verify
                    </button>
                    <button
                      type="submit"
                      name="decision"
                      value="request_changes"
                      disabled={isDeciding}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/12 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/18 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Request Changes
                    </button>
                  </div>
                </form>
              )}

              {/* VERIFIED -> Close Bug */}
              {bug.status === "VERIFIED" && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() =>
                    runAction(
                      () => changeBugStatusAction(bug.id, "CLOSED"),
                      "Bug closed."
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Close Verified Bug
                </button>
              )}

              {/* CLOSED -> Reopen Bug */}
              {bug.status === "CLOSED" && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() =>
                    runAction(
                      () => changeBugStatusAction(bug.id, "OPEN"),
                      "Bug reopened."
                    )
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reopen Bug
                </button>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Separate Expandable Activity & History Dropdown */}
      <ActivityHistoryDropdown
        entries={activities}
        emptyMessage="No Bug activity recorded yet."
      />
    </div>
  );
}
