import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, getRoleHomePath } from "@/lib/auth";

async function RoleRedirectHandler() {
  const user = await getCurrentUser();
  if (!user) {
    return redirect("/login");
  }
  return redirect(getRoleHomePath(user.role));
}

export default function AuthRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
          Redirecting to your workspace...
        </div>
      }
    >
      <RoleRedirectHandler />
    </Suspense>
  );
}
