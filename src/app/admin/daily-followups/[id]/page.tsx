import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  FolderKanban,
  UserCheck,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getAdminDailyFollowUpDetail } from "@/lib/daily-followup";
import { getStorageStatus } from "@/lib/storage";
import { formatMinutesToDuration } from "@/lib/validations/daily-followup";
import { AttachmentsSection } from "@/components/collaboration/AttachmentsSection";
import { FollowUpStatusBadge } from "@/components/daily-followup/FollowUpStatusBadge";
import { AdminDailyFollowUpReviewForm } from "@/components/admin/AdminDailyFollowUpReviewForm";

export const metadata: Metadata = {
  title: "Follow-up Details — Admin | ProjectFlow",
};

async function AdminDailyFollowUpDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const { id } = await params;

  const [entry, storageStatus] = await Promise.all([
    getAdminDailyFollowUpDetail(id),
    Promise.resolve(getStorageStatus()),
  ]);

  if (!entry) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/daily-followups"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Daily Follow-ups
        </Link>

        <FollowUpStatusBadge status={entry.status} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Documentation Body */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 text-xs font-bold text-foreground">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {entry.entryDate}
              </span>
              <Link
                href={`/admin/employees/${entry.employee.id}`}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground hover:text-accent"
              >
                <UserCheck className="h-4 w-4 text-muted-foreground/80" aria-hidden="true" />
                {entry.employee.name ?? entry.employee.email}
              </Link>
              <Link
                href={`/admin/projects/${entry.project.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground/85 hover:text-foreground"
              >
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                {entry.project.name}
              </Link>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatMinutesToDuration(entry.timeSpentMinutes)}
              </span>
            </div>

            {(entry.task || entry.reportedIssue) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {entry.task && (
                  <Link
                    href={`/admin/tasks/${entry.task.id}`}
                    className="rounded-xl border border-accent/45 bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent/20"
                  >
                    Linked Task: {entry.task.issueKey} — {entry.task.title}
                  </Link>
                )}
                {entry.reportedIssue && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-warning/45 bg-warning/15 px-3 py-1.5 text-xs font-semibold text-foreground">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Unlisted Issue Reported: {entry.reportedIssue}
                  </span>
                )}
              </div>
            )}

            <div className="mt-5 space-y-4 text-xs">
              <div className="rounded-xl bg-background p-4">
                <h3 className="font-bold text-foreground">
                  Today&apos;s Work Completed
                </h3>
                <p className="mt-1.5 whitespace-pre-line leading-relaxed text-foreground/85">
                  {entry.workCompleted}
                </p>
              </div>

              {entry.workInProgress && (
                <div className="rounded-xl bg-background p-4">
                  <h3 className="font-bold text-foreground">Work In Progress</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-foreground/85">
                    {entry.workInProgress}
                  </p>
                </div>
              )}

              {entry.issuesFaced && (
                <div className="rounded-xl border border-warning/45 bg-warning/15 p-4">
                  <h3 className="font-bold text-foreground">
                    Issues / Problems Faced
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-foreground">
                    {entry.issuesFaced}
                  </p>
                </div>
              )}

              {entry.blockers && (
                <div className="rounded-xl border border-destructive/35 bg-destructive/12 p-4">
                  <h3 className="font-bold text-destructive">Blockers</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-destructive">
                    {entry.blockers}
                  </p>
                </div>
              )}

              {entry.followUpRequired && (
                <div className="rounded-xl border border-accent/45 bg-secondary p-4">
                  <h3 className="font-bold text-foreground">
                    Follow-up Required
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-foreground">
                    {entry.followUpRequired}
                  </p>
                </div>
              )}

              {entry.tomorrowsPlan && (
                <div className="rounded-xl bg-background p-4">
                  <h3 className="font-bold text-foreground">
                    Tomorrow&apos;s Plan
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-foreground/85">
                    {entry.tomorrowsPlan}
                  </p>
                </div>
              )}

              {entry.additionalNotes && (
                <div className="rounded-xl bg-background p-4">
                  <h3 className="font-bold text-foreground">Additional Notes</h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-foreground/85">
                    {entry.additionalNotes}
                  </p>
                </div>
              )}
            </div>
          </section>

          <AttachmentsSection
            targetType="followup"
            targetId={entry.id}
            currentUserId={admin.id}
            currentUserRole={Role.ADMIN}
            attachments={entry.attachments}
            storageStatus={storageStatus}
          />
        </div>

        {/* Review Sidebar */}
        <div className="space-y-4">
          <AdminDailyFollowUpReviewForm
            followUpId={entry.id}
            currentStatus={entry.status}
            currentAdminNote={entry.adminNote}
          />
        </div>
      </div>
    </div>
  );
}

export default function AdminDailyFollowUpDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-12 animate-pulse rounded-xl bg-secondary" />
          <div className="h-96 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <AdminDailyFollowUpDetailContent params={params} />
    </Suspense>
  );
}
