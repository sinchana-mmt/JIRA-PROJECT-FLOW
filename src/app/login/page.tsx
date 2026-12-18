import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUser, getRoleHomePath } from "@/lib/auth";
import { isGoogleOAuthConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Login — ProjectFlow",
  description: "Sign in to your ProjectFlow workspace.",
};

const ERROR_MESSAGES: Record<string, string> = {
  AccountInactive:
    "Your account is currently inactive. Please contact your workspace administrator.",
  OAuthUnverifiedEmail:
    "Your Google account email is not verified and cannot be used to sign in.",
  GoogleNotConfigured:
    "Google OAuth is not configured yet. Please set AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET or sign in with email and password.",
  OAuthAccountNotLinked:
    "This email is already registered with another sign-in method.",
  AccessDenied: "Access denied. Please contact your workspace administrator.",
  Configuration:
    "Authentication configuration error. Please verify AUTH_SECRET and provider environment variables.",
};

async function LoginContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ registered?: string; invited?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect(getRoleHomePath(user.role));
  }

  const params = await searchParamsPromise;
  const registered = params.registered === "1";
  const invited = params.invited === "1";
  const errorMessage = params.error
    ? ERROR_MESSAGES[params.error] ?? "Unable to sign in. Please try again."
    : undefined;

  return (
    <LoginForm
      registered={registered}
      invited={invited}
      errorMessage={errorMessage}
      googleConfigured={isGoogleOAuthConfigured()}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; invited?: string; error?: string }>;
}) {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your ProjectFlow workspace"
    >
      <Suspense
        fallback={
          <div className="space-y-4 py-6 text-center text-sm text-muted-foreground">
            Loading sign-in form...
          </div>
        }
      >
        <LoginContent searchParamsPromise={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
