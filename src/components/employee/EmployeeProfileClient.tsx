"use client";

import { useActionState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Phone,
  Save,
  User,
} from "lucide-react";
import {
  updateEmployeeProfileAction,
  type EmployeeFormState,
} from "@/app/actions/employees";

interface EmployeeProfileClientProps {
  initialData: {
    name: string;
    phone: string;
    image: string;
  };
}

const INITIAL_STATE: EmployeeFormState = {};

/**
 * Allows the logged-in employee to update only permitted personal details
 * (name, phone number, profile image URL).
 */
export function EmployeeProfileClient({
  initialData,
}: EmployeeProfileClientProps) {
  const [state, formAction, isPending] = useActionState(
    updateEmployeeProfileAction,
    INITIAL_STATE,
  );

  return (
    <section className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="border-b border-border pb-4">
        <h3 className="text-base font-bold text-foreground">
          Update Personal Details
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          You may update your display name, phone number, and profile image URL.
          Employee ID, email, department, designation, and role are managed by
          your administrator.
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{state.error}</p>
        </div>
      )}

      {state.success && state.message && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-success/35 bg-success/12 p-3.5 text-xs text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{state.message}</p>
        </div>
      )}

      <form action={formAction} className="mt-5 space-y-5" noValidate>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Employee Name <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1.5">
              <User
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="profile-name"
                name="name"
                type="text"
                required
                defaultValue={initialData.name}
                placeholder="Your full name"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.name?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.name[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Phone Number
            </label>
            <div className="relative mt-1.5">
              <Phone
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                defaultValue={initialData.phone}
                placeholder="+1 555 234 5678"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.phone?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.phone[0]}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-image"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Profile Image URL{" "}
            <span className="font-normal text-muted-foreground/80">(Optional)</span>
          </label>
          <div className="relative mt-1.5">
            <ImageIcon
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="profile-image"
              name="image"
              type="url"
              defaultValue={initialData.image}
              placeholder="https://example.com/avatar.jpg"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.image?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.image[0]}
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-border pt-4">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
