"use client";

import { useState } from "react";
import type { Role } from "@prisma/client";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import type { ExternalSystemPublicStatus } from "@/lib/env";

interface ExternalIssueSystemCardProps {
  role: Role;
  status: ExternalSystemPublicStatus;
}

interface IntegrationApiResponse {
  ok: boolean;
  configured: boolean;
  mode: "api" | "redirect" | "unconfigured" | "error";
  upstreamStatus?: number;
  launchUrl?: string;
  message: string;
  summary?: Record<string, string | number | boolean | null>;
  error?: string;
}

/**
 * Prominent card & CTA inside Admin and Employee Issues & Follow-ups pages
 * to connect with or launch the external issue management system through
 * the server-side Next.js API route (`/api/integrations/external-issues`).
 */
export function ExternalIssueSystemCard({
  role,
  status,
}: ExternalIssueSystemCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
    launchUrl?: string;
    summary?: Record<string, string | number | boolean | null>;
  } | null>(null);

  async function handleOpenExternalSystem() {
    if (isLoading) return;
    setIsLoading(true);
    setFeedback(null);

    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      const res = await fetch("/api/integrations/external-issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "launch",
          idempotencyKey,
        }),
      });

      const payload = (await res.json()) as IntegrationApiResponse;

      if (!res.ok || !payload.ok) {
        setFeedback({
          kind: "error",
          text:
            payload.message ??
            payload.error ??
            "Unable to connect to the external issue system right now.",
        });
        return;
      }

      if (payload.launchUrl && /^https?:\/\//i.test(payload.launchUrl)) {
        window.open(payload.launchUrl, "_blank", "noopener,noreferrer");
      }

      setFeedback({
        kind: "success",
        text: payload.message,
        launchUrl: payload.launchUrl,
        summary: payload.summary,
      });
    } catch {
      setFeedback({
        kind: "error",
        text: "Network error while contacting the ProjectFlow external integration route.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section
      aria-label="External Issue Management System Integration"
      className="rounded-2xl border border-accent/45 bg-gradient-to-r from-white via-secondary/45 to-white p-5 shadow-xs transition-shadow hover:shadow-md"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-accent/40 bg-secondary text-accent shadow-2xs">
            <Globe className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold tracking-tight text-foreground">
                External Issue Management System
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                <ExternalLink
                  className="h-3 w-3 text-accent"
                  aria-hidden="true"
                />
                External System
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  status.configured
                    ? "bg-success/12 text-success"
                    : "bg-warning/15 text-foreground"
                }`}
              >
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {status.configured ? "API Configured" : "Awaiting API Config"}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              {role === "ADMIN"
                ? "Connect to your dedicated external issue tracker through ProjectFlow's secure server-side API gateway without replacing internal tickets or bugs."
                : "Access the external issue management portal using your authorized ProjectFlow session while keeping internal tickets and project bugs synced separately."}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center shrink-0">
          <button
            type="button"
            disabled={isLoading}
            onClick={handleOpenExternalSystem}
            className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-primary/15 transition-all duration-150 hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Connecting...
              </>
            ) : (
              <>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Open External Issue System
              </>
            )}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`mt-4 flex flex-col gap-2 rounded-xl border p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
            feedback.kind === "error"
              ? "border-destructive/35 bg-destructive/10 text-destructive"
              : "border-success/35 bg-success/10 text-foreground"
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.kind === "error" ? (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-success"
                aria-hidden="true"
              />
            )}
            <div className="space-y-1">
              <p className="font-semibold">{feedback.text}</p>
              {feedback.summary && (
                <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  {Object.entries(feedback.summary).map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded border border-border bg-white px-2 py-0.5 font-mono text-foreground"
                    >
                      {k}: {String(v)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {feedback.launchUrl && (
            <a
              href={feedback.launchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent"
            >
              Launch in New Tab
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
