"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SharePermission } from "@prisma/client";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createShareLinkAction,
  revokeShareLinkAction,
  updateCustomerIssuePrefixAction,
} from "@/app/actions/issueflow";
import { SHARE_PERMISSION_LABELS } from "@/lib/issueflow-utils";

export interface CustomerShareLinkRow {
  id: string;
  permission: SharePermission;
  expiresAt: string | null;
  revokedAt: string | null;
  isExpired: boolean;
  hasAccessCode: boolean;
  createdAt: string;
  createdByName: string | null;
  recipients: Array<{ id: string; email: string }>;
}

interface CustomerShareLinksPanelProps {
  customerId: string;
  issueKey: string | null;
  canEditIssueKey: boolean;
  shareLinks: CustomerShareLinkRow[];
}

export function CustomerShareLinksPanel({
  customerId,
  issueKey,
  canEditIssueKey,
  shareLinks,
}: CustomerShareLinksPanelProps) {
  const router = useRouter();
  const [prefixDraft, setPrefixDraft] = useState(issueKey ?? "");
  const [permission, setPermission] = useState<SharePermission>("READ");
  const [expiresAt, setExpiresAt] = useState("");
  const [recipientsRaw, setRecipientsRaw] = useState("");
  const [requireAccessCode, setRequireAccessCode] = useState(false);

  const [createdBanner, setCreatedBanner] = useState<{
    url: string;
    accessCode: string | null;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ ok?: string; err?: string }>({});
  const [isPending, startTransition] = useTransition();

  const handleSavePrefix = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback({});
    startTransition(async () => {
      const res = await updateCustomerIssuePrefixAction(customerId, prefixDraft);
      if (!res.success) {
        setFeedback({ err: res.error ?? "Unable to update prefix." });
        return;
      }
      setFeedback({ ok: res.message ?? "Issue prefix updated." });
      router.refresh();
    });
  };

  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback({});
    setCreatedBanner(null);
    const recipients = recipientsRaw
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    startTransition(async () => {
      const res = await createShareLinkAction({
        customerId,
        permission,
        expiresAt: expiresAt || null,
        recipients,
        requireAccessCode,
      });
      if (!res.success || !res.shareToken) {
        setFeedback({ err: res.error ?? "Unable to create share link." });
        return;
      }
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      setCreatedBanner({
        url: `${origin}/share/${res.shareToken}`,
        accessCode: res.accessCode ?? null,
      });
      setRecipientsRaw("");
      setExpiresAt("");
      setRequireAccessCode(false);
      router.refresh();
    });
  };

  const handleRevoke = (linkId: string) => {
    setFeedback({});
    startTransition(async () => {
      const res = await revokeShareLinkAction(customerId, linkId);
      if (!res.success) {
        setFeedback({ err: res.error ?? "Unable to revoke link." });
        return;
      }
      setFeedback({ ok: "Share link revoked." });
      router.refresh();
    });
  };

  return (
    <section className="rounded-2xl border border-border bg-white p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <Link2 className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
          <div>
            <h3 className="text-base font-bold text-foreground">
              IssueFlow Prefix &amp; Customer Share Links
            </h3>
            <p className="text-xs text-muted-foreground">
              Share non-internal customer issues safely via tokenized portal links.
            </p>
          </div>
        </div>

        <form onSubmit={handleSavePrefix} className="flex items-center gap-2">
          <input
            type="text"
            value={prefixDraft}
            disabled={!canEditIssueKey || isPending}
            onChange={(e) => setPrefixDraft(e.target.value.toUpperCase())}
            placeholder="Prefix (e.g. ACME)"
            className="w-32 rounded-xl border border-border bg-background px-3 py-1.5 font-mono text-xs font-bold uppercase disabled:opacity-60"
          />
          {canEditIssueKey && (
            <button
              type="submit"
              disabled={isPending || prefixDraft.trim().length < 2}
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold hover:bg-secondary disabled:opacity-50"
            >
              Set Prefix
            </button>
          )}
        </form>
      </div>

      {feedback.err && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.err}</span>
        </div>
      )}
      {feedback.ok && (
        <div className="flex items-center gap-2 rounded-xl border border-success/35 bg-success/10 p-3 text-xs text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.ok}</span>
        </div>
      )}

      {createdBanner && (
        <div className="rounded-xl border border-accent/50 bg-secondary p-4 text-xs space-y-2">
          <p className="font-bold text-foreground">
            Share Link Created (copy now — shown once):
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded-lg border border-border bg-white px-3 py-1.5 font-mono text-[11px]">
              {createdBanner.url}
            </code>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(createdBanner.url)}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 font-semibold text-white"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy URL
            </button>
          </div>
          {createdBanner.accessCode && (
            <p className="font-semibold text-foreground">
              One-Time Access Code:{" "}
              <code className="rounded bg-white px-2 py-0.5 font-mono text-accent">
                {createdBanner.accessCode}
              </code>
            </p>
          )}
        </div>
      )}

      <form
        onSubmit={handleCreateLink}
        className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-background/50 p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground">
            Permission Tier
          </label>
          <select
            value={permission}
            onChange={(e) => setPermission(e.target.value as SharePermission)}
            className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="READ">Read Only</option>
            <option value="COMMENT">Read + Comment</option>
            <option value="UPLOAD">Read + Comment + Upload</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground">
            Expiry (optional)
          </label>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground">
            Allowed Emails (optional)
          </label>
          <input
            type="text"
            value={recipientsRaw}
            onChange={(e) => setRecipientsRaw(e.target.value)}
            placeholder="client@company.com, ops@company.com"
            className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-col justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground pt-1">
            <input
              type="checkbox"
              checked={requireAccessCode}
              onChange={(e) => setRequireAccessCode(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            <KeyRound className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Require Access Code
          </label>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Generate Share Link
          </button>
        </div>
      </form>

      {shareLinks.length > 0 && (
        <ul className="divide-y divide-border text-xs">
          {shareLinks.map((link) => {
            const isRevoked = Boolean(link.revokedAt);
            const isExpired = link.isExpired;
            return (
              <li
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {SHARE_PERMISSION_LABELS[link.permission]}
                    </span>
                    {link.hasAccessCode && (
                      <span className="rounded bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                        Access Code Protected
                      </span>
                    )}
                    {isRevoked ? (
                      <span className="rounded bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                        Revoked
                      </span>
                    ) : isExpired ? (
                      <span className="rounded bg-warning/20 px-2 py-0.5 text-[10px] font-semibold">
                        Expired
                      </span>
                    ) : (
                      <span className="rounded bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {link.recipients.length > 0
                      ? `Recipients: ${link.recipients.map((r) => r.email).join(", ")}`
                      : "Open to anyone with the link"}
                    {link.expiresAt
                      ? ` · Expires ${new Date(link.expiresAt).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>

                {!isRevoked && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRevoke(link.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Revoke
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
