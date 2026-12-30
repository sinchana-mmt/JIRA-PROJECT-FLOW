import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  AUTH_ERROR_MESSAGES,
  LoginLandingView,
} from "@/components/auth/LoginLandingView";
import { getCurrentUser, getRoleHomePath } from "@/lib/auth";
import { isGoogleOAuthConfigured, isKeycloakConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Login — ProjectFlow",
  description: "Your workspace for projects and team collaboration.",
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
    ? AUTH_ERROR_MESSAGES[params.error] ?? "Unable to sign in. Please try again."
    : undefined;

  return (
    <LoginLandingView
      registered={registered}
      invited={invited}
      errorMessage={errorMessage}
      googleConfigured={isGoogleOAuthConfigured()}
      keycloakConfigured={isKeycloakConfigured()}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; invited?: string; error?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground">
          Loading sign-in form...
        </div>
      }
    >
      <LoginContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
