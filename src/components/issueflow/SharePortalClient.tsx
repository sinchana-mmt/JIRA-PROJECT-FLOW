"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  CustomerIssuePriority,
  CustomerIssueStatus,
  SharePermission,
} from "@prisma/client";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Lock,
  MessageSquare,
  Paperclip,
  Send,
  Upload,
} from "lucide-react";
import { formatFileSize } from "@/lib/file-validation";
import {
  CustomerIssuePriorityBadge,
  CustomerIssueStatusBadge,
} from "@/components/issueflow/IssueFlowBadges";

export function ShareGateForm({
  token,
  needsEmail,
  needsCode,
}: {
  token: string;
  needsEmail: boolean;
  needsCode: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/share/${token}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Verification failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error verifying access.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <section className="w-full max-w-md rounded-2xl border border-border bg-white p-7 shadow-sm space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">
              Customer Issue Portal
            </h1>
            <p className="text-xs text-muted-foreground">
              Verify your access details to view issues.
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsEmail && (
            <div>
              <label className="block text-xs font-semibold text-foreground">
                Authorized Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm"
              />
            </div>
          )}

          {needsCode && (
            <div>
              <label className="block text-xs font-semibold text-foreground">
                Access Code
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="8-character code"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2 font-mono text-sm uppercase"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Verifying..." : "Continue"}
          </button>
        </form>
      </section>
    </main>
  );
}

export function ShareIssueDetailClient({
  token,
  customerName,
  permission,
  verifiedEmail,
  issue,
}: {
  token: string;
  customerName: string;
  permission: SharePermission;
  verifiedEmail: string | null;
  issue: {
    id: string;
    key: string;
    title: string;
    description: string;
    status: CustomerIssueStatus;
    priority: CustomerIssuePriority;
    branchName: string | null;
    reportedAt: string;
    comments: Array<{
      id: string;
      authorName: string;
      fromCustomer: boolean;
      body: string;
      createdAt: string;
    }>;
    attachments: Array<{
      id: string;
      fileName: string;
      sizeBytes: number;
      uploadedByName: string;
    }>;
  };
}) {
  const router = useRouter();
  const canComment = permission === "COMMENT" || permission === "UPLOAD";
  const canUpload = permission === "UPLOAD";

  const [authorName, setAuthorName] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const postComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/share/${token}/issues/${issue.id}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            body: commentBody,
            authorName: verifiedEmail ? undefined : authorName,
          }),
        }
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Unable to post comment.");
        return;
      }
      setCommentBody("");
      router.refresh();
    } catch {
      setError("Network error posting comment.");
    } finally {
      setBusy(false);
    }
  };

  const uploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      if (!verifiedEmail && authorName.trim()) {
        fd.set("authorName", authorName.trim());
      }
      const res = await fetch(
        `/api/share/${token}/issues/${issue.id}/attachments`,
        {
          method: "POST",
          body: fd,
        }
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Unable to upload file.");
        return;
      }
      setFile(null);
      router.refresh();
    } catch {
      setError("Network error uploading file.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/share/${token}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All {customerName} Issues
        </Link>
        {verifiedEmail && (
          <span className="text-xs text-muted-foreground">
            Verified as <strong className="text-foreground">{verifiedEmail}</strong>
          </span>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-accent/45 bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold">
            {issue.key}
          </span>
          <CustomerIssueStatusBadge status={issue.status} />
          <CustomerIssuePriorityBadge priority={issue.priority} />
          {issue.branchName && (
            <span className="text-xs text-muted-foreground">
              {issue.branchName}
            </span>
          )}
        </div>
        <h1 className="text-lg font-bold text-foreground">{issue.title}</h1>
        <p className="whitespace-pre-wrap text-sm text-foreground/90">
          {issue.description || "No description provided."}
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">
            Updates &amp; Comments ({issue.comments.length})
          </h2>
        </div>

        <div className="space-y-3">
          {issue.comments.length === 0 ? (
            <p className="text-xs text-muted-foreground">No shared comments yet.</p>
          ) : (
            issue.comments.map((c) => (
              <div
                key={c.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  c.fromCustomer
                    ? "border-accent/40 bg-secondary/45"
                    : "border-border bg-background"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">{c.authorName}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(c.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm">{c.body}</p>
              </div>
            ))
          )}
        </div>

        {canComment && (
          <form onSubmit={postComment} className="space-y-3 border-t border-border pt-4">
            {!verifiedEmail && (
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name (optional)"
                className="w-full max-w-xs rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
            )}
            <textarea
              rows={3}
              required
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Write a reply..."
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy || !commentBody.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Post Reply
            </button>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Paperclip className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">
            Attachments ({issue.attachments.length})
          </h2>
        </div>

        {issue.attachments.length === 0 ? (
          <p className="text-xs text-muted-foreground">No shared files yet.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {issue.attachments.map((att) => (
              <li key={att.id} className="flex items-center justify-between py-2">
                <span>
                  <strong className="text-foreground">{att.fileName}</strong>{" "}
                  <span className="text-muted-foreground">
                    ({formatFileSize(att.sizeBytes)} · {att.uploadedByName})
                  </span>
                </span>
                <a
                  href={`/api/share/${token}/attachments/${att.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 font-semibold hover:bg-secondary"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  Download
                </a>
              </li>
            ))}
          </ul>
        )}

        {canUpload && (
          <form
            onSubmit={uploadFile}
            className="flex flex-wrap items-center gap-3 border-t border-border pt-4"
          >
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-xs"
            />
            <button
              type="submit"
              disabled={busy || !file}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold hover:bg-secondary disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Upload File
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
