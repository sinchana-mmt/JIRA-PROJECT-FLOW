import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { hashInviteToken } from "@/lib/employees";
import { AuthShell } from "@/components/auth/AuthShell";
import { AcceptInviteForm } from "@/components/auth/AcceptInviteForm";

export const metadata: Metadata = {
  title: "Accept Invitation — ProjectFlow",
  description: "Set your password to activate your ProjectFlow employee account.",
};

async function InviteContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await paramsPromise;
  const tokenHash = hashInviteToken(token);

  const invite = await prisma.employeeInvite.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          name: true,
          email: true,
          isActive: true,
        },
      },
    },
  });

  if (!invite || invite.acceptedAt || invite.expiresAt <= new Date()) {
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-4 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <div>
            <p className="font-semibold">Invitation link invalid or expired</p>
            <p className="mt-1 leading-relaxed">
              This invitation may have already been used or expired. Please
              ask your workspace administrator to generate a new invite link.
            </p>
          </div>
        </div>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Go to Login
        </Link>
      </div>
    );
  }

  if (!invite.user.isActive) {
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/45 bg-warning/15 p-4 text-xs text-foreground">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            This employee account is currently inactive. Contact your workspace
            administrator to reactivate it.
          </p>
        </div>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <AcceptInviteForm
      token={token}
      employeeName={invite.user.name ?? "Team Member"}
      employeeEmail={invite.user.email}
    />
  );
}

export default function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <AuthShell
      title="Activate Your Account"
      subtitle="Set a password to join your ProjectFlow workspace"
    >
      <Suspense
        fallback={
          <div className="py-6 text-center text-sm text-muted-foreground">
            Validating invitation link...
          </div>
        }
      >
        <InviteContent paramsPromise={params} />
      </Suspense>
    </AuthShell>
  );
}
