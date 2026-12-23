"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { IssuePriority, IssueStatus, Role } from "@prisma/client";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FolderKanban,
  HelpCircle,
  History,
  ListChecks,
  Loader2,
  MessageSquare,
  Pencil,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import {
  addIssueNoteAction,
  assignIssueAction,
  changeIssuePriorityAction,
  changeIssueStatusAction,
  reassignIssueDepartmentAction,
  updateIssueDetailsAction,
  updateIssueResolutionAction,
  type IssueActionState,
} from "@/app/actions/issues";
import type { IssueDetailResult } from "@/lib/issues";
import type { StorageStatus } from "@/lib/storage";
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
} from "@/lib/validations/issue";
import { UserAvatar } from "@/components/UserAvatar";
import { AttachmentsSection } from "@/components/collaboration/AttachmentsSection";
import {
  IssuePriorityBadge,
  IssueStatusBadge,
  IssueTypeBadge,
} from "@/components/issues/IssueBadges";
import {
  SearchableEmployeeSelect,
  type EmployeeSelectOption,
} from "@/components/shared/SearchableEmployeeSelect";

interface IssueDetailClientProps {
  role: Role;
  currentUserId: string;
  detail: IssueDetailResult;
  departments: Array<{ id: string; name: string }>;
  employees: EmployeeSelectOption[];
  storageStatus: StorageStatus;
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

export function IssueDetailClient({
  role,
  currentUserId,
  detail,
  departments,
  employees,
  storageStatus,
}: IssueDetailClientProps) {
  const router = useRouter();
  const isAdmin = role === "ADMIN";
  const basePath = isAdmin ? "/admin/issues" : "/employee/issues";
  const { issue, issueNotes, history, attachments, departmentMembers, permissions } =
    detail;

  const [departmentId, setDepartmentId] = useState(issue.department?.id ?? "");
  const [assigneeId, setAssigneeId] = useState(issue.assignedTo?.id ?? "");
  const [priority, setPriority] = useState<IssuePriority>(issue.priority);
  const [status, setStatus] = useState<IssueStatus>(issue.status);
  const [resolutionText, setResolutionText] = useState(
    issue.resolutionDetails ?? ""
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const [editingDetails, setEditingDetails] = useState(false);
  const [editState, editFormAction, isSavingDetails] = useActionState(
    async (prev: IssueActionState, fd: FormData) => {
      const res = await updateIssueDetailsAction(prev, fd);
      if (res.success) {
        setEditingDetails(false);
        router.refresh();
      }
      return res;
    },
    {}
  );

  const [resolutionState, resolutionFormAction, isSavingResolution] =
    useActionState(async (prev: IssueActionState, fd: FormData) => {
      const res = await updateIssueResolutionAction(prev, fd);
      if (res.success) {
        router.refresh();
      }
      return res;
    }, {});

  const [noteContent, setNoteContent] = useState("");
  const [noteState, noteFormAction, isAddingNote] = useActionState(
    async (prev: IssueActionState, fd: FormData) => {
      const res = await addIssueNoteAction(prev, fd);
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
        setError(res.error ?? "Unable to update ticket.");
        return;
      }
      setFeedback(okMsg);
      router.refresh();
    });
  };

  const assignablePool = isAdmin ? employees : departmentMembers;
  const isClosedOrResolved =
    issue.status === "RESOLVED" || issue.status === "CLOSED";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={basePath}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Tickets
        </Link>

        {(permissions.isAdmin || permissions.isReporter) && (
          <button
            type="button"
            onClick={() => setEditingDetails((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-secondary"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {editingDetails ? "Cancel Edit" : "Edit Ticket"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Main Content */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-accent/45 bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
                {issue.ticketKey}
              </span>
              {issue.department && (
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                  <Building2 className="h-3 w-3 text-accent" aria-hidden="true" />
                  {issue.department.name}
                </span>
              )}
              <IssueTypeBadge issueType={issue.issueType} />
              <IssuePriorityBadge priority={issue.priority} />
              <IssueStatusBadge status={issue.status} />
            </div>

            {editingDetails ? (
              <form action={editFormAction} className="mt-4 space-y-4">
                <input type="hidden" name="issueId" value={issue.id} />
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Title
                  </label>
                  <input
                    name="title"
                    type="text"
                    required
                    defaultValue={issue.title}
                    className="w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Description
                  </label>
                  <textarea
                    name="description"
                    rows={4}
                    required
                    defaultValue={issue.description}
                    className="w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">
                    Additional Notes
                  </label>
                  <textarea
                    name="notes"
                    rows={3}
                    defaultValue={issue.notes ?? ""}
                    className="w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground"
                  />
                </div>
                {editState.error && (
                  <p className="text-xs text-destructive">{editState.error}</p>
                )}
                <button
                  type="submit"
                  disabled={isSavingDetails}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
                >
                  {isSavingDetails && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Save Details
                </button>
              </form>
            ) : (
              <>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
                  {issue.title}
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {issue.description}
                </p>

                {issue.notes && (
                  <div className="mt-5 rounded-xl border border-border bg-secondary/50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-foreground">
                      Additional Notes
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-foreground/85">
                      {issue.notes}
                    </p>
                  </div>
                )}

                {issue.resolutionDetails && (
                  <div className="mt-4 rounded-xl border border-success/40 bg-success/10 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-success">
                      Resolution Details
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs text-foreground">
                      {issue.resolutionDetails}
                    </p>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Reporter Waiting-on-Employee Banner OR Resolution Confirmation */}
          {!permissions.canManageTicket &&
            permissions.isReporter &&
            issue.status === "WAITING_FOR_EMPLOYEE" && (
              <div className="rounded-2xl border border-warning/50 bg-warning/15 p-4 text-xs text-foreground">
                <p className="font-bold">
                  Information Requested by {issue.department?.name ?? "Department"}
                </p>
                <p className="mt-1">
                  Please reply in the Ticket Comments section below or upload any
                  supporting attachments so the team can proceed.
                </p>
              </div>
            )}

          {!permissions.canManageTicket &&
            permissions.isReporter &&
            issue.status === "RESOLVED" && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-success/40 bg-success/10 p-4 text-xs">
                <div>
                  <p className="font-bold text-foreground">
                    This ticket was marked Resolved
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Confirm and close this ticket, or reopen it if more help is
                    needed.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      runAction(
                        () => changeIssueStatusAction(issue.id, "CLOSED"),
                        "Ticket confirmed closed."
                      )
                    }
                    className="rounded-xl bg-success px-3.5 py-2 font-semibold text-white hover:opacity-95"
                  >
                    Confirm &amp; Close
                  </button>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() =>
                      runAction(
                        () => changeIssueStatusAction(issue.id, "OPEN"),
                        "Ticket reopened."
                      )
                    }
                    className="rounded-xl border border-border bg-white px-3.5 py-2 font-semibold text-foreground hover:bg-secondary"
                  >
                    Reopen Ticket
                  </button>
                </div>
              </div>
            )}

          {/* Immutable Ticket Discussion Section */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare
                  className="h-4.5 w-4.5 text-accent"
                  aria-hidden="true"
                />
                <h3 className="text-base font-bold text-foreground">
                  Ticket Comments &amp; Discussion ({issueNotes.length})
                </h3>
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                Permanent history
              </span>
            </div>

            {issueNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-5 text-center text-xs text-muted-foreground">
                No comments yet. Use the form below for questions, department
                updates, or employee replies.
              </p>
            ) : (
              <ul className="space-y-3">
                {issueNotes.map((note) => (
                  <li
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
                        <span className="text-xs font-semibold text-foreground">
                          {note.author.name ?? note.author.email}
                        </span>
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                          {note.author.role}
                        </span>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDateTime(note.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-foreground/85">
                      {note.content}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            <form
              action={noteFormAction}
              className="space-y-3 border-t border-border pt-4"
            >
              <input type="hidden" name="issueId" value={issue.id} />
              <textarea
                name="content"
                rows={3}
                required
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write an update, question, or reply (comments cannot be edited or deleted once posted)..."
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
              {noteState.error && (
                <p className="text-xs text-destructive">{noteState.error}</p>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAddingNote || !noteContent.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {isAddingNote ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Post Comment
                </button>
              </div>
            </form>
          </section>

          {/* Ticket Attachments */}
          <AttachmentsSection
            targetType="issue"
            targetId={issue.id}
            currentUserId={currentUserId}
            currentUserRole={role}
            attachments={attachments}
            storageStatus={storageStatus}
          />
        </div>

        {/* Right Column: Metadata, Department/Admin Controls & Audit History */}
        <div className="space-y-6 lg:col-span-5">
          {/* Metadata */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3 text-xs">
            <h3 className="text-base font-bold text-foreground">
              Ticket Summary
            </h3>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Department</span>
              <span className="font-semibold text-foreground">
                {issue.department?.name ?? "Unassigned"}
              </span>
            </div>

            {issue.customer && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-muted-foreground">Customer</span>
                <Link
                  href={`${isAdmin ? "/admin" : "/employee"}/customers/${issue.customer.id}`}
                  className="font-semibold text-foreground hover:text-accent hover:underline"
                >
                  {issue.customer.customerCode} · {issue.customer.name}
                </Link>
              </div>
            )}

            {issue.branch && (
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-muted-foreground">Branch</span>
                {issue.customer ? (
                  <Link
                    href={`${isAdmin ? "/admin" : "/employee"}/customers/${issue.customer.id}/branches/${issue.branch.id}`}
                    className="font-semibold text-foreground hover:text-accent hover:underline"
                  >
                    {issue.branch.branchCode} · {issue.branch.name}
                    {issue.branch.city ? ` (${issue.branch.city})` : ""}
                  </Link>
                ) : (
                  <span className="font-semibold text-foreground">
                    {issue.branch.branchCode} · {issue.branch.name}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Reported By</span>
              <span className="font-semibold text-foreground">
                {issue.reportedBy.name ?? issue.reportedBy.email}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Assigned To</span>
              <span className="font-semibold text-foreground">
                {issue.assignedTo
                  ? issue.assignedTo.name ?? issue.assignedTo.email
                  : "Unassigned"}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                Project
              </span>
              {issue.project ? (
                <Link
                  href={`${isAdmin ? "/admin" : "/employee"}/projects/${issue.project.id}`}
                  className="font-semibold text-accent hover:underline"
                >
                  {issue.project.name}
                </Link>
              ) : (
                <span className="text-muted-foreground">General</span>
              )}
            </div>

            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                Related Task
              </span>
              {issue.task ? (
                <Link
                  href={`${isAdmin ? "/admin" : "/employee"}/tasks/${issue.task.id}`}
                  className="font-semibold text-accent hover:underline"
                >
                  {issue.task.title}
                </Link>
              ) : (
                <span className="text-muted-foreground">None</span>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Submitted On</span>
              <span className="text-foreground/85">
                {formatDateTime(issue.createdAt)}
              </span>
            </div>

            {issue.resolvedAt && (
              <div className="flex items-center justify-between border-t border-border pt-2.5">
                <span className="text-muted-foreground">Resolved On</span>
                <span className="font-semibold text-success">
                  {formatDateTime(issue.resolvedAt)}
                </span>
              </div>
            )}
          </section>

          {/* Ticket Management Controls: Admin OR Authorized Department Member */}
          {permissions.canManageTicket && (
            <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
              <h3 className="text-base font-bold text-foreground">
                {isAdmin
                  ? "Admin Ticket Controls"
                  : `${issue.department?.name ?? "Department"} Queue Controls`}
              </h3>

              {isAdmin && departments.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Route / Reassign Department
                  </label>
                  <select
                    value={departmentId}
                    disabled={isMutating}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      if (!nextDept) return;
                      setDepartmentId(nextDept);
                      runAction(
                        () => reassignIssueDepartmentAction(issue.id, nextDept),
                        "Ticket routed to department."
                      );
                    }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Assign{" "}
                  {isAdmin ? "Responsible Employee" : "Department Member"}
                </label>
                <SearchableEmployeeSelect
                  options={assignablePool}
                  value={assigneeId}
                  disabled={isMutating}
                  onChange={(next) => {
                    setAssigneeId(next);
                    runAction(
                      () => assignIssueAction(issue.id, next || null),
                      "Ticket assignee updated."
                    );
                  }}
                  placeholder="Search and assign employee..."
                  emptyLabel="Unassigned"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {isAdmin && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Priority
                    </label>
                    <select
                      value={priority}
                      disabled={isMutating}
                      onChange={(e) => {
                        const next = e.target.value as IssuePriority;
                        setPriority(next);
                        runAction(
                          () => changeIssuePriorityAction(issue.id, next),
                          "Priority updated."
                        );
                      }}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      {ISSUE_PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={isAdmin ? "" : "sm:col-span-2"}>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ticket Status
                  </label>
                  <select
                    value={status}
                    disabled={isMutating}
                    onChange={(e) => {
                      const next = e.target.value as IssueStatus;
                      setStatus(next);
                      runAction(
                        () =>
                          changeIssueStatusAction(
                            issue.id,
                            next,
                            next === "RESOLVED" ? resolutionText : undefined
                          ),
                        "Status updated."
                      );
                    }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    {ISSUE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Resolution Details Form */}
              <form
                action={resolutionFormAction}
                className="space-y-2 border-t border-border pt-3"
              >
                <input type="hidden" name="issueId" value={issue.id} />
                <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Resolution Details
                </label>
                <textarea
                  name="resolutionDetails"
                  rows={2}
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                  placeholder="Document how the issue was investigated and fixed..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
                />
                {resolutionState.error && (
                  <p className="text-xs text-destructive">
                    {resolutionState.error}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={isSavingResolution || !resolutionText.trim()}
                    className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-50"
                  >
                    Save Resolution Notes
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                {issue.status !== "WAITING_FOR_EMPLOYEE" &&
                  !isClosedOrResolved && (
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => {
                        setStatus("WAITING_FOR_EMPLOYEE");
                        runAction(
                          () =>
                            changeIssueStatusAction(
                              issue.id,
                              "WAITING_FOR_EMPLOYEE"
                            ),
                          "Requested additional info from employee."
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-warning/55 bg-warning/15 px-3 py-2 text-xs font-semibold text-foreground hover:bg-warning/25 disabled:opacity-60"
                    >
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Request Info
                    </button>
                  )}

                {issue.status !== "RESOLVED" && issue.status !== "CLOSED" && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => {
                      setStatus("RESOLVED");
                      runAction(
                        () =>
                          changeIssueStatusAction(
                            issue.id,
                            "RESOLVED",
                            resolutionText
                          ),
                        "Ticket marked Resolved."
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-success px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Resolve Ticket
                  </button>
                )}

                {isClosedOrResolved && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => {
                      setStatus("IN_PROGRESS");
                      runAction(
                        () => changeIssueStatusAction(issue.id, "IN_PROGRESS"),
                        "Ticket reopened."
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-accent/55 bg-secondary px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-accent/20 disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reopen Ticket
                  </button>
                )}

                {issue.status !== "CLOSED" && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => {
                      setStatus("CLOSED");
                      runAction(
                        () => changeIssueStatusAction(issue.id, "CLOSED"),
                        "Ticket closed."
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Close
                  </button>
                )}
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}
              {feedback && <p className="text-xs text-success">{feedback}</p>}
            </section>
          )}

          {/* Ticket Audit History */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
              <h3 className="text-base font-bold text-foreground">
                Ticket History ({history.length})
              </h3>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-muted-foreground">No history yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {history.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-xl border border-border bg-background p-3 text-xs"
                  >
                    <p className="text-foreground">
                      <span className="font-semibold">
                        {entry.actor.name ?? entry.actor.email}
                      </span>{" "}
                      {entry.action}
                    </p>
                    {(entry.oldValue || entry.newValue) && (
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {entry.oldValue ? `${entry.oldValue} → ` : ""}
                        <span className="font-semibold text-foreground">
                          {entry.newValue ?? "None"}
                        </span>
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-muted-foreground/80">
                      {formatDateTime(entry.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
