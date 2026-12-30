"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  CustomerIssuePriority,
  CustomerIssueStatus,
  Role,
} from "@prisma/client";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Download,
  History,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import {
  CUSTOMER_ISSUE_PRIORITIES,
  CUSTOMER_ISSUE_PRIORITY_META,
  CUSTOMER_ISSUE_STATUSES,
  CUSTOMER_ISSUE_STATUS_META,
  formatDateInTimeZone,
} from "@/lib/issueflow-utils";
import { formatFileSize } from "@/lib/file-validation";
import {
  addCustomerIssueCommentAction,
  assignCustomerIssueAction,
  deleteCustomerIssueAction,
  deleteCustomerIssueCommentAction,
  escalateCustomerIssueAction,
  updateCustomerIssueAction,
} from "@/app/actions/issueflow";
import {
  CustomerIssuePriorityBadge,
  CustomerIssueStatusBadge,
} from "@/components/issueflow/IssueFlowBadges";

interface IssueDetailProps {
  role: Role;
  currentUserId: string;
  timeZone: string;
  issue: {
    id: string;
    key: string;
    title: string;
    description: string | null;
    status: CustomerIssueStatus;
    priority: CustomerIssuePriority;
    reporterName: string;
    reportedAt: string;
    dueDate: string | null;
    closedAt: string | null;
    archivedAt: string | null;
    updatedAt: string;
    customer: {
      id: string;
      name: string;
      branches: Array<{ id: string; branchCode: string; name: string }>;
    };
    branch: { id: string; branchCode: string; name: string } | null;
    assignee: { id: string; name: string | null; email: string } | null;
    escalatedTo: { id: string; name: string | null; email: string } | null;
    comments: Array<{
      id: string;
      authorId: string | null;
      authorName: string;
      body: string;
      internal: boolean;
      shareLinkId: string | null;
      createdAt: string;
    }>;
    attachments: Array<{
      id: string;
      fileName: string;
      sizeBytes: number;
      uploadedById: string | null;
      uploadedByName: string;
      shareLinkId: string | null;
      shareable: boolean;
      createdAt: string;
    }>;
    activities: Array<{
      id: string;
      actorName: string;
      action: string;
      field: string | null;
      oldValue: string | null;
      newValue: string | null;
      createdAt: string;
    }>;
    assignments: Array<{
      id: string;
      actorName: string;
      fromName: string;
      toName: string;
      createdAt: string;
    }>;
    escalations: Array<{
      id: string;
      actorName: string;
      fromName: string;
      toName: string;
      reason: string;
      createdAt: string;
    }>;
  };
  employees: Array<{ id: string; name: string | null; email: string }>;
}

export function IssueFlowDetailClient({
  role,
  currentUserId,
  timeZone,
  issue,
  employees,
}: IssueDetailProps) {
  const router = useRouter();
  const isAdmin = role === "ADMIN";
  const basePath = isAdmin ? "/admin/issueflow" : "/employee/issueflow";
  const customerPath = isAdmin
    ? `/admin/customers/${issue.customer.id}`
    : `/employee/customers/${issue.customer.id}`;

  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(issue.title);
  const [descDraft, setDescDraft] = useState(issue.description ?? "");
  const [branchDraft, setBranchDraft] = useState(issue.branch?.id ?? "");
  const [dueDraft, setDueDraft] = useState(issue.dueDate ?? "");

  const [assigneeId, setAssigneeId] = useState(issue.assignee?.id ?? "");
  const [escalateToId, setEscalateToId] = useState("");
  const [escalateReason, setEscalateReason] = useState("");

  const [commentBody, setCommentBody] = useState("");
  const [shareCommentWithCustomer, setShareCommentWithCustomer] = useState(false);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [shareFileWithCustomer, setShareFileWithCustomer] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [feedback, setFeedback] = useState<{ ok?: string; err?: string }>({});
  const [isPending, startTransition] = useTransition();

  const runAction = (fn: () => Promise<{ success?: boolean; error?: string; message?: string }>) => {
    setFeedback({});
    startTransition(async () => {
      const res = await fn();
      if (!res.success) {
        setFeedback({ err: res.error ?? "Operation failed." });
        return;
      }
      setFeedback({ ok: res.message ?? "Saved." });
      router.refresh();
    });
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    runAction(async () => {
      const res = await updateCustomerIssueAction({
        issueId: issue.id,
        title: titleDraft,
        description: descDraft || null,
        branchId: branchDraft || null,
        dueDate: dueDraft || null,
        expectedUpdatedAt: issue.updatedAt,
      });
      if (res.success) setEditing(false);
      return res;
    });
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    runAction(async () => {
      const res = await addCustomerIssueCommentAction({
        issueId: issue.id,
        body: commentBody,
        internal: !shareCommentWithCustomer,
      });
      if (res.success) {
        setCommentBody("");
        setShareCommentWithCustomer(false);
      }
      return res;
    });
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    setFeedback({});
    try {
      const fd = new FormData();
      fd.set("issueId", issue.id);
      fd.set("file", uploadFile);
      fd.set("shareable", shareFileWithCustomer ? "true" : "false");
      const res = await fetch("/api/issueflow/attachments", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ err: json.error ?? "File upload failed." });
        return;
      }
      setUploadFile(null);
      setShareFileWithCustomer(false);
      setFeedback({ ok: "Attachment uploaded." });
      router.refresh();
    } catch {
      setFeedback({ err: "Network error uploading attachment." });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    setFeedback({});
    try {
      const res = await fetch(`/api/issueflow/attachments/${attachmentId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setFeedback({ err: json.error ?? "Unable to delete attachment." });
        return;
      }
      setFeedback({ ok: "Attachment deleted." });
      router.refresh();
    } catch {
      setFeedback({ err: "Network error deleting attachment." });
    }
  };

  const handleHardDelete = () => {
    if (
      !window.confirm(
        `Permanently delete ${issue.key}? All comments, attachments, and history will be removed.`
      )
    ) {
      return;
    }
    setFeedback({});
    startTransition(async () => {
      const res = await deleteCustomerIssueAction(issue.id);
      if (!res.success) {
        setFeedback({ err: res.error ?? "Unable to delete issue." });
        return;
      }
      router.push(basePath);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={basePath}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to IssueFlow
        </Link>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                runAction(() =>
                  updateCustomerIssueAction({
                    issueId: issue.id,
                    archived: !issue.archivedAt,
                  })
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
            >
              {issue.archivedAt ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Restore Issue
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  Archive
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={handleHardDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-xs font-semibold text-destructive hover:bg-destructive/15"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete Permanently
            </button>
          </div>
        )}
      </div>

      {feedback.err && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.err}</span>
        </div>
      )}
      {feedback.ok && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-success/35 bg-success/10 p-3.5 text-xs text-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.ok}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Core Details, Comments, Attachments */}
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-accent/45 bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
                    {issue.key}
                  </span>
                  <CustomerIssueStatusBadge status={issue.status} />
                  <CustomerIssuePriorityBadge priority={issue.priority} />
                  {issue.archivedAt && (
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      Archived
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-lg font-bold text-foreground">
                  {issue.title}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Customer:{" "}
                  <Link
                    href={customerPath}
                    className="font-semibold text-accent hover:underline"
                  >
                    {issue.customer.name}
                  </Link>
                  {issue.branch
                    ? ` · Branch: ${issue.branch.branchCode} (${issue.branch.name})`
                    : ""}
                  {" · "}Reported {formatDateInTimeZone(issue.reportedAt, timeZone, true)} by{" "}
                  {issue.reporterName}
                </p>
              </div>

              {!issue.archivedAt && (
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
                >
                  {editing ? (
                    <>
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </>
                  ) : (
                    <>
                      <Pencil className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      Edit
                    </>
                  )}
                </button>
              )}
            </div>

            {editing ? (
              <form onSubmit={handleSaveDetails} className="space-y-3 border-t border-border pt-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Description (visible on customer share link)
                  </label>
                  <textarea
                    rows={4}
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-foreground">
                      Branch
                    </label>
                    <select
                      value={branchDraft}
                      onChange={(e) => setBranchDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
                    >
                      <option value="">No Branch</option>
                      {issue.customer.branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.branchCode} · {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-foreground">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDraft}
                      onChange={(e) => setDueDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Description
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                  {issue.description || "No description provided."}
                </p>
              </div>
            )}
          </section>

          {/* Comments */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3 className="text-base font-bold text-foreground">
                Comments ({issue.comments.length})
              </h3>
            </div>

            <div className="space-y-3">
              {issue.comments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                  No comments yet. Use the checkbox below when you want to share a
                  reply on the customer share link.
                </p>
              ) : (
                issue.comments.map((c) => {
                  const fromCustomer = Boolean(c.shareLinkId);
                  const canDelete = isAdmin || c.authorId === currentUserId;
                  return (
                    <div
                      key={c.id}
                      className={`rounded-xl border p-3.5 text-xs ${
                        fromCustomer
                          ? "border-accent/45 bg-secondary/45"
                          : c.internal
                            ? "border-border bg-background/60"
                            : "border-success/35 bg-success/5"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-foreground">
                            {c.authorName}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              fromCustomer
                                ? "bg-accent/20 text-foreground"
                                : c.internal
                                  ? "bg-secondary text-muted-foreground"
                                  : "bg-success/15 text-success"
                            }`}
                          >
                            {fromCustomer
                              ? "From customer"
                              : c.internal
                                ? "Staff only"
                                : "Shared with customer"}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatDateInTimeZone(c.createdAt, timeZone, true)}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() =>
                              runAction(() =>
                                deleteCustomerIssueCommentAction(issue.id, c.id)
                              )
                            }
                            aria-label="Delete comment"
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">
                        {c.body}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {!issue.archivedAt && (
              <form onSubmit={handleCommentSubmit} className="space-y-3 border-t border-border pt-4">
                <textarea
                  rows={3}
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a note or customer reply (use @Name to mention teammates)..."
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={shareCommentWithCustomer}
                      onChange={(e) => setShareCommentWithCustomer(e.target.checked)}
                      className="h-4 w-4 rounded border-border"
                    />
                    Share this reply with the customer
                  </label>

                  <button
                    type="submit"
                    disabled={isPending || !commentBody.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {isPending ? (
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

          {/* Attachments */}
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Paperclip className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3 className="text-base font-bold text-foreground">
                Attachments ({issue.attachments.length})
              </h3>
            </div>

            {issue.attachments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                No files attached yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {issue.attachments.map((att) => {
                  const canDelete = isAdmin || att.uploadedById === currentUserId;
                  return (
                    <li
                      key={att.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <a
                          href={`/api/issueflow/attachments/${att.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-accent hover:underline"
                        >
                          {att.fileName}
                        </a>
                        <span className="ml-2 text-muted-foreground">
                          ({formatFileSize(att.sizeBytes)} · by {att.uploadedByName})
                        </span>
                        {att.shareable && (
                          <span className="ml-2 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                            Visible to customer
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={`/api/issueflow/attachments/${att.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-secondary"
                        >
                          <Download className="h-3 w-3" aria-hidden="true" />
                          Open
                        </a>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAttachment(att.id)}
                            className="p-1 text-muted-foreground hover:text-destructive"
                            aria-label={`Delete ${att.fileName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {!issue.archivedAt && (
              <form
                onSubmit={handleFileUpload}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="file"
                    onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                    className="text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={shareFileWithCustomer}
                      onChange={(e) => setShareFileWithCustomer(e.target.checked)}
                      className="h-4 w-4 rounded border-border"
                    />
                    Share with customer
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-50"
                >
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  )}
                  Upload File
                </button>
              </form>
            )}
          </section>
        </div>

        {/* Right: Workflow Controls, Assignment, Escalation, History */}
        <div className="space-y-6 lg:col-span-4">
          {/* Status & Priority */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-foreground">Workflow</h3>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground">
                Status
              </label>
              <select
                value={issue.status}
                disabled={isPending || Boolean(issue.archivedAt)}
                onChange={(e) =>
                  runAction(() =>
                    updateCustomerIssueAction({
                      issueId: issue.id,
                      status: e.target.value,
                    })
                  )
                }
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
              >
                {CUSTOMER_ISSUE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {CUSTOMER_ISSUE_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground">
                Priority
              </label>
              <select
                value={issue.priority}
                disabled={isPending || Boolean(issue.archivedAt)}
                onChange={(e) =>
                  runAction(() =>
                    updateCustomerIssueAction({
                      issueId: issue.id,
                      priority: e.target.value,
                    })
                  )
                }
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
              >
                {CUSTOMER_ISSUE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {CUSTOMER_ISSUE_PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Due Date</span>
                <span className="font-semibold">
                  {issue.dueDate
                    ? formatDateInTimeZone(issue.dueDate, timeZone)
                    : "None"}
                </span>
              </div>
              {issue.closedAt && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Closed</span>
                  <span className="font-semibold">
                    {formatDateInTimeZone(issue.closedAt, timeZone, true)}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Assignment */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3 className="text-sm font-bold text-foreground">Assignment</h3>
            </div>
            <div className="flex gap-2">
              <select
                value={assigneeId}
                disabled={isPending || Boolean(issue.archivedAt)}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name ?? emp.email}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isPending || Boolean(issue.archivedAt)}
                onClick={() =>
                  runAction(() =>
                    assignCustomerIssueAction({
                      issueId: issue.id,
                      assigneeId: assigneeId || null,
                    })
                  )
                }
                className="rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </section>

          {/* Escalation */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
              <h3 className="text-sm font-bold text-foreground">Escalate</h3>
            </div>
            {issue.escalatedTo && (
              <p className="text-xs text-muted-foreground">
                Currently escalated to:{" "}
                <strong className="text-foreground">
                  {issue.escalatedTo.name ?? issue.escalatedTo.email}
                </strong>
              </p>
            )}
            <select
              value={escalateToId}
              disabled={isPending || Boolean(issue.archivedAt)}
              onChange={(e) => setEscalateToId(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
            >
              <option value="">Select person to escalate to...</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name ?? emp.email}
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              value={escalateReason}
              disabled={isPending || Boolean(issue.archivedAt)}
              onChange={(e) => setEscalateReason(e.target.value)}
              placeholder="Reason for escalation..."
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
            />
            <button
              type="button"
              disabled={
                isPending ||
                Boolean(issue.archivedAt) ||
                !escalateToId ||
                escalateReason.trim().length < 3
              }
              onClick={() =>
                runAction(async () => {
                  const res = await escalateCustomerIssueAction({
                    issueId: issue.id,
                    toUserId: escalateToId,
                    reason: escalateReason,
                  });
                  if (res.success) {
                    setEscalateToId("");
                    setEscalateReason("");
                  }
                  return res;
                })
              }
              className="w-full rounded-xl border border-warning/50 bg-warning/15 px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-warning/25 disabled:opacity-50"
            >
              Escalate Issue
            </button>
          </section>

          {/* Activity History */}
          <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3 className="text-sm font-bold text-foreground">
                Activity ({issue.activities.length})
              </h3>
            </div>
            <ul className="max-h-80 space-y-2.5 overflow-y-auto text-xs">
              {issue.activities.map((act) => (
                <li key={act.id} className="border-b border-border pb-2 last:border-0">
                  <p className="font-semibold text-foreground">
                    {act.actorName}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {act.action.toLowerCase().replaceAll("_", " ")}
                    </span>
                  </p>
                  {(act.oldValue || act.newValue) && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {act.oldValue ? `${act.oldValue} -> ` : ""}
                      {act.newValue ?? ""}
                    </p>
                  )}
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {formatDateInTimeZone(act.createdAt, timeZone, true)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
