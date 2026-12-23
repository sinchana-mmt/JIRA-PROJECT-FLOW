"use client";

import { useActionState, useState, useMemo } from "react";
import Link from "next/link";
import type { ProjectStatus } from "@prisma/client";
import {
  FolderKanban,
  GitBranch,
  Calendar,
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import type { AssignableEmployeeOption } from "@/lib/projects";
import type { CustomerSelectOption } from "@/lib/customers";
import {
  createProjectAction,
  updateProjectAction,
  type ProjectFormState,
} from "@/app/actions/projects";
import { UserAvatar } from "@/components/UserAvatar";
import { SearchableCustomerSelect } from "@/components/admin/projects/SearchableCustomerSelect";

interface ProjectFormProps {
  mode: "create" | "edit";
  employees: AssignableEmployeeOption[];
  customers: CustomerSelectOption[];
  defaultCustomerId?: string;
  defaultBranchId?: string;
  initialData?: {
    id: string;
    name: string;
    customerId?: string;
    branchId?: string;
    description: string;
    startDate: string;
    deadline: string;
    status: ProjectStatus;
    progress: number;
    memberIds: string[];
  };
}

const INITIAL_STATE: ProjectFormState = {};

const STATUS_OPTIONS: Array<{ value: ProjectStatus; label: string }> = [
  { value: "PLANNING", label: "Planning" },
  { value: "ACTIVE", label: "Active" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ARCHIVED", label: "Archived" },
];

/**
 * Shared Create / Edit Project form with date validation and multi-employee assignment.
 */
export function ProjectForm({
  mode,
  employees,
  customers,
  defaultCustomerId = "",
  defaultBranchId = "",
  initialData,
}: ProjectFormProps) {
  const isEdit = mode === "edit";
  const action = isEdit ? updateProjectAction : createProjectAction;
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  const [customerOptions, setCustomerOptions] =
    useState<CustomerSelectOption[]>(customers);
  const [customerId, setCustomerId] = useState<string>(
    initialData?.customerId ?? defaultCustomerId
  );
  const [branchId, setBranchId] = useState<string>(
    initialData?.branchId ?? defaultBranchId
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(
    initialData?.memberIds ?? []
  );
  const [memberSearch, setMemberSearch] = useState("");

  const selectedCustomer = useMemo(
    () => customerOptions.find((c) => c.id === customerId) ?? null,
    [customerOptions, customerId]
  );

  const branchOptions = useMemo(() => {
    const raw = (selectedCustomer?.branches ?? []).filter(
      (b) => b.status === "ACTIVE" || (isEdit && initialData?.branchId === b.id)
    );
    const byId = new Map((selectedCustomer?.branches ?? []).map((b) => [b.id, b]));
    return raw.map((b) => {
      const parent = b.parentBranchId ? byId.get(b.parentBranchId) : null;
      const loc = [b.city, b.state].filter(Boolean).join(", ");
      const baseName = parent ? `${parent.name} → ${b.name}` : b.name;
      return {
        id: b.id,
        label: `${b.branchCode} · ${baseName}${loc ? ` (${loc})` : ""}`,
      };
    });
  }, [selectedCustomer, isEdit, initialData?.branchId]);

  const handleCustomerChange = (nextCustomerId: string) => {
    setCustomerId(nextCustomerId);
    const nextCust = customerOptions.find((c) => c.id === nextCustomerId);
    const stillValid = nextCust?.branches.some((b) => b.id === branchId);
    if (!stillValid) {
      setBranchId("");
    }
  };

  const filteredEmployees = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        (e.name ?? "").toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.employeeId ?? "").toLowerCase().includes(q) ||
        (e.department ?? "").toLowerCase().includes(q)
    );
  }, [employees, memberSearch]);

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {isEdit ? "Edit Project" : "Create New Project"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isEdit
              ? "Update project details, schedule, status, and assigned team members."
              : "Configure project scope, dates, lifecycle status, and assign employees."}
          </p>
        </div>

        <Link
          href={
            isEdit && initialData
              ? `/admin/projects/${initialData.id}`
              : "/admin/projects"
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
          <input type="hidden" name="projectId" value={initialData.id} />
        )}
        <input type="hidden" name="progress" value={initialData?.progress ?? 0} />

        {/* Hidden inputs ensure controlled member selections survive filtering */}
        {selectedIds.map((id) => (
          <input key={id} type="hidden" name="memberIds" value={id} />
        ))}

        {/* Project Name */}
        <div>
          <label
            htmlFor="project-name"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Project Name
          </label>
          <div className="relative mt-1.5">
            <FolderKanban
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="project-name"
              name="name"
              type="text"
              required
              defaultValue={initialData?.name ?? ""}
              placeholder="Customer Portal Modernization"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.name?.[0] && (
            <p className="mt-1 text-xs text-destructive">{state.fieldErrors.name[0]}</p>
          )}
        </div>

        {/* Customer (Required) + Optional Branch / Sub-Branch */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="project-customer"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Customer <span className="text-destructive">*</span>
            </label>
            <div className="mt-1.5">
              <SearchableCustomerSelect
                id="project-customer"
                name="customerId"
                initialOptions={customerOptions}
                value={customerId}
                onChange={handleCustomerChange}
                onCustomerCreated={(created) => {
                  setCustomerOptions((prev) =>
                    prev.some((c) => c.id === created.id)
                      ? prev
                      : [...prev, created]
                  );
                }}
                placeholder="Select Customer..."
              />
            </div>
            {isEdit && !initialData?.customerId && !customerId && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                This legacy project has no customer assigned yet. Select an
                existing customer or create one.
              </p>
            )}
            {state.fieldErrors?.customerId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.customerId[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-branch"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Branch / Sub-Branch{" "}
              <span className="font-normal text-muted-foreground/80">
                (Optional)
              </span>
            </label>
            <div className="relative mt-1.5">
              <GitBranch
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <select
                id="project-branch"
                name="branchId"
                value={branchId}
                disabled={!selectedCustomer || branchOptions.length === 0}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:bg-background/60 disabled:text-muted-foreground"
              >
                <option value="">
                  {!selectedCustomer
                    ? "Select a customer first"
                    : branchOptions.length === 0
                      ? "No branches configured for this customer"
                      : "All / Entire Customer"}
                </option>
                {branchOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
            {state.fieldErrors?.branchId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.branchId[0]}
              </p>
            )}
          </div>
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="project-description"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Description
          </label>
          <textarea
            id="project-description"
            name="description"
            rows={4}
            defaultValue={initialData?.description ?? ""}
            placeholder="Describe project objectives, deliverables, and key milestones..."
            className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
          {state.fieldErrors?.description?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.description[0]}
            </p>
          )}
        </div>

        {/* Dates & Status */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <label
              htmlFor="project-start-date"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Start Date
            </label>
            <div className="relative mt-1.5">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="project-start-date"
                name="startDate"
                type="date"
                defaultValue={initialData?.startDate ?? ""}
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.startDate?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.startDate[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-deadline"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Deadline
            </label>
            <div className="relative mt-1.5">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                id="project-deadline"
                name="deadline"
                type="date"
                defaultValue={initialData?.deadline ?? ""}
                className="w-full rounded-xl border border-border bg-white py-2.5 pr-3 pl-10 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
              />
            </div>
            {state.fieldErrors?.deadline?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.deadline[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-status"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Project Status
            </label>
            <select
              id="project-status"
              name="status"
              defaultValue={initialData?.status ?? "PLANNING"}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Project Members Multi-Select */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground/85">
              <Users className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Project Members ({selectedIds.length} selected)
            </span>

            {employees.length > 0 && (
              <div className="relative w-full sm:w-60">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/80"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Filter employees..."
                  aria-label="Filter employees to assign"
                  className="w-full rounded-lg border border-border bg-background py-1.5 pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </div>

          {employees.length === 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-border bg-background p-4 text-xs text-muted-foreground">
              No active employees available yet.{" "}
              <Link
                href="/admin/employees/new"
                className="font-semibold text-accent hover:underline"
              >
                Add an employee
              </Link>{" "}
              to assign team members.
            </div>
          ) : (
            <div className="mt-2 grid max-h-60 grid-cols-1 gap-2 overflow-y-auto rounded-xl border border-border bg-background p-3 sm:grid-cols-2">
              {filteredEmployees.map((emp) => {
                const checked = selectedIds.includes(emp.id);
                return (
                  <label
                    key={emp.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                      checked
                        ? "border-accent/55 bg-secondary"
                        : "border-border bg-white hover:bg-background"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMember(emp.id)}
                      className="h-4 w-4 rounded border-border text-accent focus:ring-ring"
                    />
                    <UserAvatar
                      name={emp.name}
                      email={emp.email}
                      image={emp.image}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {emp.name ?? "Employee"}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {emp.email}
                      </p>
                    </div>
                  </label>
                );
              })}
              {filteredEmployees.length === 0 && (
                <p className="col-span-full py-3 text-center text-xs text-muted-foreground">
                  No employees match &ldquo;{memberSearch}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
          <Link
            href="/admin/projects"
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
              "Create Project"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
