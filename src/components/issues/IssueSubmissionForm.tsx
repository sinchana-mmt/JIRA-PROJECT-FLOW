"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Loader2,
  Paperclip,
  Send,
  Trash2,
} from "lucide-react";
import { createIssueAction, type IssueActionState } from "@/app/actions/issues";
import type { IssueFormOptions } from "@/lib/issues";
import type { StorageStatus } from "@/lib/storage";
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_TYPE_OPTIONS,
} from "@/lib/validations/issue";
import { SearchableCustomerSelect } from "@/components/admin/projects/SearchableCustomerSelect";
import { SearchableBranchSelect } from "@/components/shared/SearchableBranchSelect";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";

interface IssueSubmissionFormProps {
  role: Role;
  reporterLabel: string;
  options: IssueFormOptions;
  storageStatus: StorageStatus;
  defaultCustomerId?: string;
  defaultBranchId?: string;
  defaultProjectId?: string;
}

export function IssueSubmissionForm({
  role,
  reporterLabel,
  options,
  storageStatus,
  defaultCustomerId = "",
  defaultBranchId = "",
  defaultProjectId = "",
}: IssueSubmissionFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backHref = role === "ADMIN" ? "/admin/issues" : "/employee/issues";

  const initialProj = defaultProjectId
    ? options.projects.find((p) => p.id === defaultProjectId) ?? null
    : null;
  const initialCustomerId =
    defaultCustomerId && options.customers.some((c) => c.id === defaultCustomerId)
      ? defaultCustomerId
      : initialProj?.customerId ?? options.customers[0]?.id ?? "";

  const [state, setState] = useState<IssueActionState>({});
  const [isPending, setIsPending] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] =
    useState(initialCustomerId);
  const [selectedBranchId, setSelectedBranchId] = useState(
    defaultBranchId || initialProj?.branchId || ""
  );
  const [selectedDepartmentId, setSelectedDepartmentId] = useState(
    options.departments[0]?.id ?? ""
  );
  const [selectedProjectId, setSelectedProjectId] = useState(
    initialProj?.id ?? ""
  );
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const selectedCustomer = useMemo(
    () => options.customers.find((c) => c.id === selectedCustomerId) ?? null,
    [options.customers, selectedCustomerId]
  );

  const customerBranches = useMemo(
    () =>
      (selectedCustomer?.branches ?? []).filter((b) => b.status === "ACTIVE"),
    [selectedCustomer]
  );

  const filteredProjects = useMemo(() => {
    return options.projects.filter((p) => {
      if (selectedCustomerId && p.customerId !== selectedCustomerId) {
        return false;
      }
      if (selectedBranchId && p.branchId && p.branchId !== selectedBranchId) {
        return false;
      }
      if (selectedBranchId && !p.branchId) {
        return false;
      }
      return true;
    });
  }, [options.projects, selectedCustomerId, selectedBranchId]);

  const filteredTasks = useMemo(() => {
    if (!selectedProjectId) {
      const allowedProjIds = new Set(filteredProjects.map((p) => p.id));
      return options.tasks.filter((t) => allowedProjIds.has(t.projectId));
    }
    return options.tasks.filter((t) => t.projectId === selectedProjectId);
  }, [options.tasks, filteredProjects, selectedProjectId]);

  const departmentFilteredEmployees = useMemo(() => {
    if (!selectedDepartmentId) return options.employees;
    const matched = options.employees.filter(
      (e) => e.departmentId === selectedDepartmentId
    );
    return matched.length > 0 ? matched : options.employees;
  }, [options.employees, selectedDepartmentId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    setIsPending(true);
    setUploadNotice(null);
    setState({});

    try {
      const result = await createIssueAction({}, formData);
      setState(result);

      if (!result.success || !result.issueId) {
        return;
      }

      if (queuedFiles.length > 0 && storageStatus.configured) {
        for (const file of queuedFiles) {
          const fd = new FormData();
          fd.append("targetType", "issue");
          fd.append("targetId", result.issueId);
          fd.append("file", file);
          const res = await fetch("/api/attachments/upload", {
            method: "POST",
            body: fd,
          });
          if (!res.ok) {
            setUploadNotice(
              "Ticket submitted, though one or more attachments failed to upload."
            );
          }
        }
      }

      router.push(`${backHref}/${result.ticketKey ?? result.issueId}`);
      router.refresh();
    } catch {
      setState({
        error: "Unable to submit ticket right now. Please try again.",
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            Raise a Support / Department Ticket
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Submitted by <span className="font-semibold">{reporterLabel}</span>.
            A unique Ticket ID will be generated and routed automatically to the
            selected department.
          </p>
        </div>

        <Link
          href={backHref}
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
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{state.error}</p>
        </div>
      )}

      {uploadNotice && (
        <div className="mb-5 rounded-xl border border-warning/45 bg-warning/15 p-3.5 text-xs text-foreground">
          {uploadNotice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <label
            htmlFor="issue-title"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Ticket Title
          </label>
          <input
            id="issue-title"
            name="title"
            type="text"
            required
            placeholder="Concise summary of the ticket, blocker, or request"
            className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
          {state.fieldErrors?.title?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.title[0]}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="issue-department"
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              <Building2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Target Department
            </label>
            <select
              id="issue-department"
              name="departmentId"
              required
              value={selectedDepartmentId}
              onChange={(e) => {
                setSelectedDepartmentId(e.target.value);
                setAssignedToId("");
              }}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
            >
              <option value="">Select Department</option>
              {options.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {options.departments.length === 0 && (
              <p className="mt-1 text-[11px] text-warning">
                No departments configured yet. Assign departments to employees in Admin → Employees.
              </p>
            )}
            {state.fieldErrors?.departmentId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.departmentId[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="issue-type"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Category
            </label>
            <select
              id="issue-type"
              name="issueType"
              defaultValue="FOLLOW_UP"
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
            >
              {ISSUE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="issue-priority"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Priority
            </label>
            <select
              id="issue-priority"
              name="priority"
              defaultValue="MEDIUM"
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
            >
              {ISSUE_PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Customer & Branch Cascading Selection */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="issue-customer"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Customer <span className="text-destructive">*</span>
            </label>
            <div className="mt-1.5">
              <SearchableCustomerSelect
                id="issue-customer"
                name="customerId"
                initialOptions={options.customers}
                value={selectedCustomerId}
                allowCreate={false}
                placeholder="Select Customer..."
                onChange={(nextCustId) => {
                  setSelectedCustomerId(nextCustId);
                  setSelectedBranchId("");
                  setSelectedProjectId("");
                  setSelectedTaskId("");
                }}
              />
            </div>
            {state.fieldErrors?.customerId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.customerId[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="issue-branch"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Branch{" "}
              <span className="font-normal text-muted-foreground/80">
                (Optional)
              </span>
            </label>
            <div className="mt-1.5">
              <SearchableBranchSelect
                id="issue-branch"
                name="branchId"
                branches={customerBranches}
                value={selectedBranchId}
                disabled={!selectedCustomer || customerBranches.length === 0}
                placeholder={
                  !selectedCustomer
                    ? "Select a customer first"
                    : customerBranches.length === 0
                      ? "No active branches for this customer"
                      : "Company-wide / Select Branch..."
                }
                onChange={(nextBranchId) => {
                  setSelectedBranchId(nextBranchId);
                  setSelectedProjectId("");
                  setSelectedTaskId("");
                }}
              />
            </div>
            {state.fieldErrors?.branchId?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.branchId[0]}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="issue-project"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Related Project (Optional)
            </label>
            <select
              id="issue-project"
              name="projectId"
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                setSelectedTaskId("");
              }}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
            >
              <option value="">None / General</option>
              {filteredProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="issue-task"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Related Task (Optional)
            </label>
            <select
              id="issue-task"
              name="taskId"
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none"
            >
              <option value="">None</option>
              {filteredTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {role === "ADMIN" && (
          <div>
            <label
              htmlFor="issue-assignee"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Assign Responsible Employee (Optional)
            </label>
            <SearchableEmployeeSelect
              id="issue-assignee"
              name="assignedToId"
              options={departmentFilteredEmployees}
              value={assignedToId}
              onChange={setAssignedToId}
              placeholder="Search and select employee..."
              emptyLabel="Route to Department Queue (Open)"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="issue-description"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Description
          </label>
          <textarea
            id="issue-description"
            name="description"
            rows={4}
            required
            placeholder="Describe the issue, requirements, or support needed..."
            className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
          {state.fieldErrors?.description?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.description[0]}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="issue-notes"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Additional Notes (Optional)
          </label>
          <textarea
            id="issue-notes"
            name="notes"
            rows={3}
            placeholder="Extra context, impact, or reproduction steps..."
            className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>

        {/* Optional Attachments */}
        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Paperclip className="h-4 w-4 text-accent" aria-hidden="true" />
              Attachments (Optional)
            </span>
            {storageStatus.configured ? (
              <label className="cursor-pointer rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary">
                Choose Files
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    if (files.length > 0) {
                      setQueuedFiles((prev) => [...prev, ...files]);
                    }
                  }}
                />
              </label>
            ) : (
              <span className="text-[11px] text-muted-foreground">
                Storage unconfigured
              </span>
            )}
          </div>

          {queuedFiles.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {queuedFiles.map((file, idx) => (
                <li
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between rounded-lg border border-border bg-white px-3 py-1.5 text-xs"
                >
                  <span className="truncate font-medium text-foreground">
                    {file.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-border pt-5">
          <Link
            href={backHref}
            className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground/85 hover:bg-background"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Submitting...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                Raise Ticket
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
