"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  User,
  BadgeCheck,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Calendar,
  Image as ImageIcon,
  Shield,
  Link2,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import {
  createEmployeeAction,
  updateEmployeeAction,
  type EmployeeFormState,
} from "@/app/actions/employees";

interface EmployeeFormProps {
  mode: "create" | "edit";
  initialData?: {
    id: string;
    employeeId: string;
    name: string;
    email: string;
    phone: string;
    department: string;
    designation: string;
    joiningDate: string;
    image: string;
    isActive: boolean;
  };
}

const INITIAL_STATE: EmployeeFormState = {};

/**
 * Shared Add/Edit Employee form enforcing EMPLOYEE-only role assignment,
 * complete HR metadata, and password / invite / temp-password onboarding.
 */
export function EmployeeForm({ mode, initialData }: EmployeeFormProps) {
  const isEdit = mode === "edit";
  const action = isEdit ? updateEmployeeAction : createEmployeeAction;
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  const [onboardingMode, setOnboardingMode] = useState<
    "password" | "invite" | "temp_password"
  >("password");
  const [showPassword, setShowPassword] = useState(false);
  const [copiedValue, setCopiedValue] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedValue(true);
      setTimeout(() => setCopiedValue(false), 2000);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const created = state.createdEmployee;
  const inviteFullUrl =
    created?.invitePath && typeof window !== "undefined"
      ? `${window.location.origin}${created.invitePath}`
      : created?.invitePath ?? "";

  if (!isEdit && state.success && created) {
    const copyPayload =
      created.onboardingMode === "invite"
        ? inviteFullUrl
        : created.temporaryPassword ?? "";

    return (
      <div className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success/12 text-success">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="mt-4 text-xl font-bold text-foreground">
          Employee Account Created
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{created.name}</span>{" "}
          (<span className="font-mono text-xs">{created.employeeId}</span> ·{" "}
          {created.email}) has been created with the{" "}
          <code className="font-mono font-semibold text-foreground">
            EMPLOYEE
          </code>{" "}
          role.
        </p>

        {created.onboardingMode === "password" ? (
          <div className="mt-6 rounded-xl border border-success/35 bg-success/12 p-4 text-xs text-foreground">
            The employee&apos;s password was hashed and stored securely. They can
            log in immediately on{" "}
            <code className="font-mono font-semibold">/login</code> using their
            email and assigned password.
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-accent/45 bg-secondary p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-foreground">
              {created.onboardingMode === "invite"
                ? "One-Time Invitation Link (Expires in 7 Days)"
                : "One-Time Generated Temporary Password"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {created.onboardingMode === "invite"
                ? "Share this single-use link with the employee so they can set their password:"
                : "Share this unique temporary password securely. It will not be shown again:"}
            </p>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 overflow-x-auto rounded-lg border border-accent/45 bg-white px-3 py-2 font-mono text-xs text-foreground">
                {copyPayload}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(copyPayload)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
              >
                {copiedValue ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href={`/admin/employees/${created.id}`}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:opacity-95"
          >
            View Employee Profile
          </Link>
          <Link
            href="/admin/employees"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground/85 hover:bg-background"
          >
            Back to Directory
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {isEdit ? "Edit Employee Details" : "Add New Employee"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isEdit
              ? "Update employee details, department assignment, and account status."
              : "Create an employee account with automatic EMPLOYEE role assignment."}
          </p>
        </div>

        <Link
          href={
            isEdit && initialData
              ? `/admin/employees/${initialData.id}`
              : "/admin/employees"
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </Link>
      </div>

      {state.error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <p>{state.error}</p>
        </div>
      )}

      {isEdit && state.success && state.message && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-success/35 bg-success/12 p-3.5 text-xs text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <p>{state.message}</p>
        </div>
      )}

      <form action={formAction} className="space-y-5" noValidate>
        {isEdit && initialData && (
          <input type="hidden" name="recordId" value={initialData.id} />
        )}

        {/* Row 1: Full Name & Employee ID */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="employee-name"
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
                id="employee-name"
                name="name"
                type="text"
                required
                defaultValue={initialData?.name ?? ""}
                placeholder="Jordan Taylor"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.name?.[0] && (
              <p className="mt-1 text-xs text-destructive">{state.fieldErrors.name[0]}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="employee-code"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Employee ID <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1.5">
              <BadgeCheck
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="employee-code"
                name="employeeId"
                type="text"
                required
                defaultValue={initialData?.employeeId ?? ""}
                placeholder="EMP-001"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 font-mono text-sm uppercase text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.employeeId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.employeeId[0]}
              </p>
            )}
          </div>
        </div>

        {/* Row 2: Email & Phone */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="employee-email"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Email Address <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="employee-email"
                name="email"
                type="email"
                required
                defaultValue={initialData?.email ?? ""}
                placeholder="jordan@company.com"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.email?.[0] && (
              <p className="mt-1 text-xs text-destructive">{state.fieldErrors.email[0]}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="employee-phone"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Phone Number <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1.5">
              <Phone
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="employee-phone"
                name="phone"
                type="tel"
                required
                defaultValue={initialData?.phone ?? ""}
                placeholder="+1 555 234 5678"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.phone?.[0] && (
              <p className="mt-1 text-xs text-destructive">{state.fieldErrors.phone[0]}</p>
            )}
          </div>
        </div>

        {/* Row 3: Department & Designation */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="employee-department"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Department <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1.5">
              <Building2
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="employee-department"
                name="department"
                type="text"
                required
                defaultValue={initialData?.department ?? ""}
                placeholder="Engineering"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.department?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.department[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="employee-designation"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Designation <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1.5">
              <Briefcase
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="employee-designation"
                name="designation"
                type="text"
                required
                defaultValue={initialData?.designation ?? ""}
                placeholder="Software Engineer"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.designation?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.designation[0]}
              </p>
            )}
          </div>
        </div>

        {/* Row 4: Joining Date, Profile Image & Account Status */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <label
              htmlFor="employee-joining-date"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Joining Date <span className="text-destructive">*</span>
            </label>
            <div className="relative mt-1.5">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="employee-joining-date"
                name="joiningDate"
                type="date"
                required
                defaultValue={initialData?.joiningDate || todayIso}
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.joiningDate?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.joiningDate[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="employee-image"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Profile Image <span className="text-muted-foreground/80">(Optional)</span>
            </label>
            <div className="relative mt-1.5">
              <ImageIcon
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="employee-image"
                name="image"
                type="url"
                defaultValue={initialData?.image ?? ""}
                placeholder="https://example.com/avatar.jpg"
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.image?.[0] && (
              <p className="mt-1 text-xs text-destructive">{state.fieldErrors.image[0]}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="employee-status"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Account Status
            </label>
            <select
              id="employee-status"
              name="isActive"
              defaultValue={
                initialData ? (initialData.isActive ? "true" : "false") : "true"
              }
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            >
              <option value="true">Active (Can sign in)</option>
              <option value="false">Inactive (Access suspended)</option>
            </select>
          </div>
        </div>

        {/* Locked Role Notice */}
        <div className="flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 text-xs text-muted-foreground">
          <Shield className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            Assigned Role:{" "}
            <code className="font-mono font-semibold text-foreground">
              EMPLOYEE
            </code>{" "}
            — Admin accounts cannot be created or promoted through employee
            management forms.
          </span>
        </div>

        {/* Password or Secure Invitation Setup (Create only) */}
        {!isEdit && (
          <div className="space-y-3">
            <p className="block text-xs font-semibold uppercase tracking-wide text-foreground/85">
              Password or Secure Invitation Setup
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
                  onboardingMode === "password"
                    ? "border-primary bg-secondary"
                    : "border-border bg-white hover:bg-background"
                }`}
              >
                <input
                  type="radio"
                  name="onboardingMode"
                  value="password"
                  checked={onboardingMode === "password"}
                  onChange={() => setOnboardingMode("password")}
                  className="mt-1 text-accent focus:ring-ring"
                />
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
                    Set Password
                  </span>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Assign an initial password now (hashed with bcrypt).
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
                  onboardingMode === "invite"
                    ? "border-primary bg-secondary"
                    : "border-border bg-white hover:bg-background"
                }`}
              >
                <input
                  type="radio"
                  name="onboardingMode"
                  value="invite"
                  checked={onboardingMode === "invite"}
                  onChange={() => setOnboardingMode("invite")}
                  className="mt-1 text-accent focus:ring-ring"
                />
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Link2 className="h-4 w-4 text-accent" aria-hidden="true" />
                    Invite Link
                  </span>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Single-use 7-day setup link so the employee chooses a password.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
                  onboardingMode === "temp_password"
                    ? "border-primary bg-secondary"
                    : "border-border bg-white hover:bg-background"
                }`}
              >
                <input
                  type="radio"
                  name="onboardingMode"
                  value="temp_password"
                  checked={onboardingMode === "temp_password"}
                  onChange={() => setOnboardingMode("temp_password")}
                  className="mt-1 text-accent focus:ring-ring"
                />
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <KeyRound className="h-4 w-4 text-accent" aria-hidden="true" />
                    Temp Password
                  </span>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Generates a random 14-character password automatically.
                  </p>
                </div>
              </label>
            </div>

            {onboardingMode === "password" && (
              <div>
                <label
                  htmlFor="employee-password"
                  className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
                >
                  Initial Password <span className="text-destructive">*</span>
                </label>
                <div className="relative mt-1.5 max-w-md">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                    aria-hidden="true"
                  />
                  <input
                    id="employee-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-border bg-white py-2.5 pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground/80 hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {state.fieldErrors?.password?.[0] && (
                  <p className="mt-1 text-xs text-destructive">
                    {state.fieldErrors.password[0]}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
          <Link
            href="/admin/employees"
            className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground/85 hover:bg-background"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all hover:opacity-95 disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {isEdit ? "Saving..." : "Creating..."}
              </>
            ) : isEdit ? (
              "Save Changes"
            ) : (
              "Create Employee"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
