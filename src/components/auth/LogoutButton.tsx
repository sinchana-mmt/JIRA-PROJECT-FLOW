import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";

/**
 * Server-action backed sign-out button.
 */
export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-foreground/85 shadow-xs transition-colors hover:border-destructive/35 hover:bg-destructive/12 hover:text-destructive focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Logout
      </button>
    </form>
  );
}
