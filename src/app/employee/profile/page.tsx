import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Mail,
  Phone,
  Shield,
  XCircle,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getEmployeeProfileData } from "@/lib/employee-portal";
import { UserAvatar } from "@/components/UserAvatar";
import { EmployeeProfileClient } from "@/components/employee/EmployeeProfileClient";

export const metadata: Metadata = {
  title: "My Profile — Employee | ProjectFlow",
};

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

async function EmployeeProfileContent() {
  const employee = await requireRole(Role.EMPLOYEE);
  const profile = await getEmployeeProfileData(employee.id);

  if (!profile) {
    return null;
  }

  const { user, projectCount, taskCount, completedCount } = profile;

  const details = [
    {
      label: "Employee Name",
      value: user.name ?? "Team Member",
      icon: Shield,
    },
    {
      label: "Employee ID",
      value: user.employeeId ?? "Not assigned",
      icon: BadgeCheck,
      mono: true,
    },
    {
      label: "Email Address",
      value: user.email,
      icon: Mail,
    },
    {
      label: "Phone Number",
      value: user.phone ?? "Not provided",
      icon: Phone,
    },
    {
      label: "Department",
      value: user.department ?? "Not assigned",
      icon: Building2,
    },
    {
      label: "Designation",
      value: user.designation ?? "Not assigned",
      icon: Briefcase,
    },
    {
      label: "Joining Date",
      value: formatDate(user.joiningDate ?? user.createdAt),
      icon: Calendar,
    },
    {
      label: "Account Status",
      value: user.isActive ? "Active" : "Inactive",
      icon: user.isActive ? CheckCircle2 : XCircle,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <UserAvatar
              name={user.name}
              email={user.email}
              image={user.image}
              size="lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-foreground">
                  {user.name ?? "Team Member"}
                </h2>
                {user.employeeId && (
                  <span className="rounded-md border border-border bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                    {user.employeeId}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    user.isActive
                      ? "border-success/35 bg-success/12 text-success"
                      : "border-destructive/35 bg-destructive/12 text-destructive"
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {user.isActive ? "Active" : "Inactive"}
                </span>
              </div>

              <p className="mt-1 text-xs text-muted-foreground">
                {[user.designation, user.department].filter(Boolean).join(" · ") ||
                  `Role: ${user.role}`}
              </p>
            </div>
          </div>
        </div>

        {/* All Personal & Employment Details */}
        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-border pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {details.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl border border-border bg-background p-3.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Icon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
                <p
                  className={`mt-1.5 truncate text-sm font-semibold text-foreground ${
                    item.mono ? "font-mono" : ""
                  }`}
                >
                  {item.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4 border-t border-border pt-6 text-center">
          <div className="rounded-xl bg-background p-3">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">
              Projects
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {projectCount}
            </p>
          </div>
          <div className="rounded-xl bg-background p-3">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">
              Assigned Tasks
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {taskCount}
            </p>
          </div>
          <div className="rounded-xl bg-background p-3">
            <p className="text-[11px] font-semibold uppercase text-muted-foreground">
              Completed
            </p>
            <p className="mt-1 text-2xl font-extrabold text-success">
              {completedCount}
            </p>
          </div>
        </div>
      </section>

      <EmployeeProfileClient
        initialData={{
          name: user.name ?? "",
          email: user.email,
          phone: user.phone ?? "",
          image: user.image ?? "",
        }}
      />
    </div>
  );
}

export default function EmployeeProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl h-64 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EmployeeProfileContent />
    </Suspense>
  );
}
