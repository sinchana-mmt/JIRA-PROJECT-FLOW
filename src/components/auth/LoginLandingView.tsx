import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { LoginForm } from "@/components/auth/LoginForm";

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  AccountInactive:
    "Your account is currently inactive. Please contact your workspace administrator.",
  OAuthUnverifiedEmail:
    "Your Google account email is not verified and cannot be used to sign in.",
  GoogleNotConfigured:
    "Google OAuth is not configured yet. Please set AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET or sign in with email and password.",
  KeycloakNotConfigured:
    "Keycloak SSO is not configured yet. Please set AUTH_KEYCLOAK_ID, AUTH_KEYCLOAK_SECRET, and AUTH_KEYCLOAK_ISSUER or sign in with email and password.",
  OAuthAccountNotLinked:
    "This email is already registered with another sign-in method.",
  AccessDenied: "Access denied. Please contact your workspace administrator.",
  Configuration:
    "Authentication configuration error. Please verify AUTH_SECRET and provider environment variables.",
};

interface LoginLandingViewProps {
  registered?: boolean;
  invited?: boolean;
  errorMessage?: string;
  googleConfigured: boolean;
  keycloakConfigured: boolean;
}

/**
 * Editorial warm-minimalist login view inspired by Mysore Minds,
 * serving as both `/` and `/login` for Admin and Employee workspace access.
 */
export function LoginLandingView({
  registered = false,
  invited = false,
  errorMessage,
  googleConfigured,
  keycloakConfigured,
}: LoginLandingViewProps) {
  return (
    <div className="relative flex min-h-screen flex-col bg-background bg-grid-slate text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-secondary/65 via-background/35 to-transparent"
      />

      <header className="relative z-10 border-b border-border/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <BrandLogo href="/" />
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/75 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span
              className="h-1.5 w-1.5 rounded-full bg-accent"
              aria-hidden="true"
            />
            Internal Portal
          </div>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <div className="w-full max-w-[440px] rounded-[24px] border border-border bg-white p-7 shadow-[0_20px_50px_-24px_rgba(33,28,23,0.16)] sm:p-9">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-secondary/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/85">
              <ShieldCheck
                className="h-3.5 w-3.5 text-accent"
                aria-hidden="true"
              />
              Workspace Sign In
            </div>

            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
              ProjectFlow
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Your workspace for projects and team collaboration.
            </p>
          </div>

          <div className="my-6 border-t border-border" />

          <LoginForm
            registered={registered}
            invited={invited}
            errorMessage={errorMessage}
            googleConfigured={googleConfigured}
            keycloakConfigured={keycloakConfigured}
          />
        </div>
      </main>

      <footer className="relative z-10 border-t border-border/70 bg-white/60 py-4 text-center text-xs text-muted-foreground">
        ProjectFlow &middot; Internal Project &amp; Team Collaboration
      </footer>
    </div>
  );
}
