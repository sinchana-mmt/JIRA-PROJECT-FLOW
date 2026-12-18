"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, Lock, ArrowRight, AlertCircle, Loader2 } from "lucide-react";
import { acceptInviteAction, type InviteAcceptState } from "@/app/actions/invite";

interface AcceptInviteFormProps {
  token: string;
  employeeName: string;
  employeeEmail: string;
}

const INITIAL_STATE: InviteAcceptState = {};

/**
 * Form allowing an invited employee to set their personal password.
 */
export function AcceptInviteForm({
  token,
  employeeName,
  employeeEmail,
}: AcceptInviteFormProps) {
  const [state, formAction, isPending] = useActionState(
    acceptInviteAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-secondary p-3.5 text-xs text-foreground/85">
        <p className="font-semibold text-foreground">Account: {employeeName}</p>
        <p className="mt-0.5 text-muted-foreground">{employeeEmail}</p>
      </div>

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
        <input type="hidden" name="token" value={token} />

        <div>
          <label
            htmlFor="invite-password"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Create Password
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="invite-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Minimum 8 characters"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground"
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
            htmlFor="invite-confirm-password"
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
              id="invite-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              placeholder="Re-enter your password"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground/80 hover:text-muted-foreground"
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
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all hover:opacity-95 disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Activating account...
            </>
          ) : (
            <>
              Set Password &amp; Activate Account
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
