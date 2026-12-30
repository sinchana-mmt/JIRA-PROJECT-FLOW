"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { loginAction, type AuthActionState } from "@/app/actions/auth";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { KeycloakAuthButton } from "@/components/auth/KeycloakAuthButton";

interface LoginFormProps {
  registered?: boolean;
  invited?: boolean;
  errorMessage?: string;
  googleConfigured: boolean;
  keycloakConfigured: boolean;
}

const INITIAL_STATE: AuthActionState = {};

/**
 * Credential, Keycloak OIDC, and Google OAuth sign-in form with client feedback.
 */
export function LoginForm({
  registered = false,
  invited = false,
  errorMessage,
  googleConfigured,
  keycloakConfigured,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE);
  const [showPassword, setShowPassword] = useState(false);

  const activeError = state.error ?? errorMessage;

  return (
    <div className="space-y-5">
      {(registered || invited) && !activeError && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-success/35 bg-success/12 p-3.5 text-xs text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <p>
            {invited
              ? "Your employee account is now activated. Sign in with your email and new password."
              : "Your account has been created. Sign in with your email and password to access your workspace."}
          </p>
        </div>
      )}

      {activeError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <p>{activeError}</p>
        </div>
      )}

      <form action={formAction} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Email Address
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="name@company.com"
              className="w-full rounded-xl border border-border bg-background/40 py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.email?.[0] && (
            <p className="mt-1 text-xs text-destructive">{state.fieldErrors.email[0]}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-accent hover:text-foreground"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              className="w-full rounded-xl border border-border bg-background/40 py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground focus:outline-none"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {state.fieldErrors?.password?.[0] && (
            <p className="mt-1 text-xs text-destructive">{state.fieldErrors.password[0]}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all duration-150 hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Signing in...
            </>
          ) : (
            <>
              Login
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 shrink text-xs font-medium text-muted-foreground/80">
          or continue with SSO
        </span>
        <div className="flex-grow border-t border-border" />
      </div>

      <div className="space-y-2.5">
        <KeycloakAuthButton configured={keycloakConfigured} />
        {googleConfigured && (
          <GoogleAuthButton
            label="Continue with Google"
            configured={googleConfigured}
          />
        )}
      </div>
    </div>
  );
}
