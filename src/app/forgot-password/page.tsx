import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

export const metadata: Metadata = {
  title: "Forgot Password — ProjectFlow",
  description: "Password recovery information for ProjectFlow workspaces.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Password Recovery"
      subtitle="How to regain access to your ProjectFlow account"
    >
      <div className="space-y-5">
        <div className="rounded-xl border border-border bg-secondary p-4 text-sm text-foreground/85">
          <div className="flex items-start gap-3">
            <KeyRound
              className="mt-0.5 h-5 w-5 shrink-0 text-accent"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-foreground">
                Self-service reset is not enabled yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Automated email password reset is not configured in this stage.
                Please contact your workspace administrator to verify or reset
                your account credentials, or sign in with Google if your
                organization uses Google OAuth.
              </p>
            </div>
          </div>
        </div>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-95"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Login
        </Link>
      </div>
    </AuthShell>
  );
}
