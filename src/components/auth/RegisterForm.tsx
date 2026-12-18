"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { registerAction, type AuthActionState } from "@/app/actions/auth";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";

interface RegisterFormProps {
  googleConfigured: boolean;
}

const INITIAL_STATE: AuthActionState = {};

/**
 * Public employee registration form with client/server validation feedback
 * and password visibility toggles.
 */
export function RegisterForm({ googleConfigured }: RegisterFormProps) {
  const [state, formAction, isPending] = useActionState(
    registerAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  return (
    <div className="space-y-5">
      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <p>{state.error}</p>
        </div>
      )}

      <form action={formAction} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Full Name
          </label>
          <div className="relative mt-1.5">
            <User
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              placeholder="Alex Morgan"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.name?.[0] && (
            <p className="mt-1 text-xs text-destructive">{state.fieldErrors.name[0]}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-email"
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
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="alex@company.com"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.email?.[0] && (
            <p className="mt-1 text-xs text-destructive">{state.fieldErrors.email[0]}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Minimum 8 characters"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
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

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Confirm Password
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Re-enter your password"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground focus:outline-none"
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {state.fieldErrors?.confirmPassword?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.confirmPassword[0]}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all duration-150 hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating account...
            </>
          ) : (
            <>
              Create Account
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 shrink text-xs font-medium text-muted-foreground/80">
          or sign up with
        </span>
        <div className="flex-grow border-t border-border" />
      </div>

      <GoogleAuthButton
        label="Sign up with Google"
        configured={googleConfigured}
      />

      <p className="text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-accent hover:text-foreground"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
