import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getCurrentUser, getRoleHomePath } from "@/lib/auth";
import { isGoogleOAuthConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Register — ProjectFlow",
  description: "Create your ProjectFlow employee account.",
};

async function RegisterContent() {
  const user = await getCurrentUser();
  if (user) {
    redirect(getRoleHomePath(user.role));
  }

  return <RegisterForm googleConfigured={isGoogleOAuthConfigured()} />;
}

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Join your team workspace on ProjectFlow"
    >
      <Suspense
        fallback={
          <div className="space-y-4 py-6 text-center text-sm text-muted-foreground">
            Loading registration form...
          </div>
        }
      >
        <RegisterContent />
      </Suspense>
    </AuthShell>
  );
}
