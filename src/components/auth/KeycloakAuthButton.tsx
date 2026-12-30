"use client";

import { KeyRound } from "lucide-react";
import { keycloakSignInAction } from "@/app/actions/auth";

interface KeycloakAuthButtonProps {
  label?: string;
  configured: boolean;
}

/**
 * Renders the Keycloak OIDC sign-in button when configured, or a compact
 * configuration note while email/password fallback is in use.
 */
export function KeycloakAuthButton({
  label = "Continue with Keycloak SSO",
  configured,
}: KeycloakAuthButtonProps) {
  if (!configured) {
    return (
      <div className="rounded-xl border border-border bg-secondary/45 p-3 text-xs text-muted-foreground">
        <div className="flex items-start gap-2">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">Keycloak SSO Ready</p>
            <p className="mt-0.5 leading-relaxed">
              Set <code className="font-mono font-semibold text-foreground">AUTH_KEYCLOAK_ID</code>,{" "}
              <code className="font-mono font-semibold text-foreground">AUTH_KEYCLOAK_SECRET</code>, and{" "}
              <code className="font-mono font-semibold text-foreground">AUTH_KEYCLOAK_ISSUER</code> in{" "}
              <code className="font-mono font-semibold text-foreground">.env</code> to enable Keycloak sign-in.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form action={keycloakSignInAction}>
      <button
        type="submit"
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-accent/45 bg-secondary px-4 py-2.5 text-sm font-semibold text-foreground shadow-xs transition-all duration-150 hover:border-accent hover:bg-accent/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
        {label}
      </button>
    </form>
  );
}
