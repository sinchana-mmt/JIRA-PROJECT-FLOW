import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  HardDrive,
  KeyRound,
  Shield,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { isGoogleOAuthConfigured } from "@/lib/env";
import { getWorkspaceFollowUpSettings } from "@/lib/daily-followup";
import { getIssueNotificationRules } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { getStorageStatus } from "@/lib/storage";
import { UserAvatar } from "@/components/UserAvatar";
import { ProfilePictureUpload } from "@/components/shared/ProfilePictureUpload";
import { FollowUpPolicyToggle } from "@/components/admin/FollowUpPolicyToggle";
import { IssueNotificationRulesPanel } from "@/components/admin/IssueNotificationRulesPanel";

export const metadata: Metadata = {
  title: "Settings — Admin | ProjectFlow",
};

interface ConfigCheckItem {
  label: string;
  configured: boolean;
  detail: string;
  icon: typeof Database;
}

async function checkDatabaseConnectivity(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

async function AdminSettingsContent() {
  const admin = await requireRole(Role.ADMIN);
  const [dbHealthy, googleConfigured, storageStatus, followUpSettings, issueRules] =
    await Promise.all([
      checkDatabaseConnectivity(),
      Promise.resolve(isGoogleOAuthConfigured()),
      Promise.resolve(getStorageStatus()),
      getWorkspaceFollowUpSettings(),
      getIssueNotificationRules(),
    ]);

  const hasAuthSecret = Boolean(
    process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim(),
  );
  const hasCronSecret = Boolean(process.env.CRON_SECRET?.trim());

  const checks: ConfigCheckItem[] = [
    {
      label: "PostgreSQL Database",
      configured: dbHealthy,
      detail: dbHealthy
        ? "Connected and responding to Prisma queries."
        : "Database connection failed. Verify DATABASE_URL and PostgreSQL service.",
      icon: Database,
    },
    {
      label: "Auth.js Session Secret",
      configured: hasAuthSecret,
      detail: hasAuthSecret
        ? "AUTH_SECRET is configured for signed JWT sessions."
        : "Set AUTH_SECRET in .env before deploying to production.",
      icon: KeyRound,
    },
    {
      label: "Google OAuth Sign-In",
      configured: googleConfigured,
      detail: googleConfigured
        ? "AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are active."
        : "Optional: add AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET in .env to enable Google login.",
      icon: Shield,
    },
    {
      label: "Private Attachment Storage",
      configured: storageStatus.configured,
      detail: storageStatus.configured
        ? `Active driver: ${storageStatus.driver} (max ${storageStatus.maxUploadMb} MB per file).`
        : storageStatus.message ?? "Storage driver is not configured.",
      icon: HardDrive,
    },
    {
      label: "Scheduled Overdue Cron Secret",
      configured: hasCronSecret,
      detail: hasCronSecret
        ? "CRON_SECRET is set for POST /api/cron/overdue-tasks."
        : "Optional for HTTP cron: set CRON_SECRET or schedule `npm run cron:overdue`.",
      icon: Clock,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Admin Account Summary */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar
              name={admin.name}
              email={admin.email}
              image={admin.image}
              size="lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-foreground">
                  {admin.name ?? "Workspace Administrator"}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  ADMIN
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{admin.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/notifications"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Notification Center
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary/90"
            >
              Workload &amp; Reports
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-5 border-t border-border pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Admin Profile Picture (JPG below 10 MB)
          </p>
          <ProfilePictureUpload
            name={admin.name}
            email={admin.email}
            initialImage={admin.image}
            autoSaveSelf
            compact
          />
        </div>
      </section>

      {/* Daily Follow-up Policy */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Daily Follow-up Documentation Policy
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Control whether employees can backdate daily follow-up submissions.
            </p>
          </div>
          <Link
            href="/admin/daily-followups"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:text-foreground"
          >
            Open Documentation Dashboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <FollowUpPolicyToggle
          initialAllowBackdated={followUpSettings.allowBackdatedFollowups}
        />
      </section>

      {/* Issue & Bug Notification Recipient Rules */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="mb-4">
          <h3 className="text-base font-bold text-foreground">
            Issue &amp; Bug Notification Rules
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Configure which authorized roles and teams are notified when tickets or project bugs are raised.
          </p>
        </div>
        <IssueNotificationRulesPanel initialRules={issueRules} />
      </section>

      {/* Environment & Integration Readiness */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-foreground">
            Workspace Environment &amp; Readiness
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Live server-side configuration checks. Environment secret values are never exposed in the browser.
          </p>
        </div>

        <ul className="mt-5 divide-y divide-border">
          {checks.map((check) => {
            const Icon = check.icon;
            return (
              <li
                key={check.label}
                className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground/85">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {check.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{check.detail}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-semibold sm:self-center ${
                    check.configured
                      ? "bg-success/12 text-success"
                      : "bg-warning/15 text-foreground"
                  }`}
                >
                  {check.configured ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {check.configured ? "Configured" : "Attention Needed"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminSettingsContent />
    </Suspense>
  );
}
