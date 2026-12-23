"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  AlertCircle,
  ArrowLeft,
  Bug,
  Loader2,
  Paperclip,
  Send,
  Trash2,
} from "lucide-react";
import { createBugAction, type BugActionState } from "@/app/actions/bugs";
import type { BugFormProjectOption } from "@/lib/bugs";
import type { CustomerSelectOption } from "@/lib/customers";
import type { StorageStatus } from "@/lib/storage";
import { BUG_PRIORITY_OPTIONS } from "@/lib/validations/bug";
import { SearchableCustomerSelect } from "@/components/admin/projects/SearchableCustomerSelect";
import { SearchableBranchSelect } from "@/components/shared/SearchableBranchSelect";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";
import { SearchableProjectSelect } from "@/components/shared/SearchableProjectSelect";

interface BugSubmissionFormProps {
  role: Role;
  reporterLabel: string;
  customers: CustomerSelectOption[];
  projects: BugFormProjectOption[];
  storageStatus: StorageStatus;
  defaultCustomerId?: string;
  defaultBranchId?: string;
  defaultProjectId?: string;
}

export function BugSubmissionForm({
  role,
  reporterLabel,
  customers,
  projects,
  storageStatus,
  defaultCustomerId = "",
  defaultBranchId = "",
  defaultProjectId = "",
}: BugSubmissionFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backHref = role === "ADMIN" ? "/admin/issues?view=bugs" : "/employee/issues?view=bugs";
  const detailBaseHref = role === "ADMIN" ? "/admin/issues" : "/employee/issues";

  const initialProjectObj =
    defaultProjectId && projects.some((p) => p.id === defaultProjectId)
      ? projects.find((p) => p.id === defaultProjectId) ?? null
      : projects[0] ?? null;

  const initialCustomerId =
    defaultCustomerId && customers.some((c) => c.id === defaultCustomerId)
      ? defaultCustomerId
      : initialProjectObj?.customerId ?? customers[0]?.id ?? "";

  const [state, setState] = useState<BugActionState>({});
  const [isPending, setIsPending] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] =
    useState(initialCustomerId);
  const [selectedBranchId, setSelectedBranchId] = useState(
    defaultBranchId || initialProjectObj?.branchId || ""
  );
  const [selectedProjectId, setSelectedProjectId] = useState(
    initialProjectObj?.id ?? ""
  );
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [progress, setProgress] = useState(0);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const customerBranches = useMemo(
    () =>
      (selectedCustomer?.branches ?? []).filter((b) => b.status === "ACTIVE"),
    [selectedCustomer]
  );

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (selectedCustomerId && p.customerId !== selectedCustomerId) {
        return false;
      }
      if (selectedBranchId && p.branchId !== selectedBranchId) {
        return false;
      }
      return true;
    });
  }, [projects, selectedCustomerId, selectedBranchId]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const projectTasks = selectedProject?.tasks ?? [];
  const projectMembers = selectedProject?.members ?? [];

  const handleCustomerChange = (nextCustId: string) => {
    setSelectedCustomerId(nextCustId);
    setSelectedBranchId("");
    const firstMatching = projects.find((p) => p.customerId === nextCustId);
    setSelectedProjectId(firstMatching?.id ?? "");
    setSelectedTaskId("");
    setAssignedToId("");
  };

  const handleBranchChange = (nextBranchId: string) => {
    setSelectedBranchId(nextBranchId);
    const matching = projects.filter(
      (p) =>
        (!selectedCustomerId || p.customerId === selectedCustomerId) &&
        (!nextBranchId || p.branchId === nextBranchId)
    );
    if (!matching.some((p) => p.id === selectedProjectId)) {
      setSelectedProjectId(matching[0]?.id ?? "");
      setSelectedTaskId("");
      setAssignedToId("");
    }
  };

  const handleProjectChange = (nextProjectId: string) => {
    setSelectedProjectId(nextProjectId);
    const nextProj = projects.find((p) => p.id === nextProjectId);
    if (nextProj?.customerId && nextProj.customerId !== selectedCustomerId) {
      setSelectedCustomerId(nextProj.customerId);
    }
    if (nextProj?.branchId && nextProj.branchId !== selectedBranchId) {
      setSelectedBranchId(nextProj.branchId);
    }
    setSelectedTaskId("");
    setAssignedToId("");
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    setIsPending(true);
    setUploadNotice(null);
    setState({});

    try {
      const result = await createBugAction({}, formData);
      setState(result);

      if (!result.success || !result.bugId) {
        return;
      }

      if (queuedFiles.length > 0 && storageStatus.configured) {
        for (const file of queuedFiles) {
          const fd = new FormData();
          fd.append("targetType", "issue");
          fd.append("targetId", result.bugId);
          fd.append("file", file);
          const res = await fetch("/api/attachments/upload", {
            method: "POST",
            body: fd,
          });
          if (!res.ok) {
            setUploadNotice(
              "Bug created, though one or more attachments failed to upload."
            );
          }
        }
      }

      router.push(`${detailBaseHref}/${result.bugKey ?? result.bugId}`);
      router.refresh();
    } catch {
      setState({
        error: "Unable to create bug right now. Please try again.",
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Bug className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="text-lg font-bold text-foreground">
              Report a Project Bug
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Reported by <span className="font-semibold">{reporterLabel}</span>.
            All members of the selected project will be able to collaborate,
            update progress, and peer-review the fix.
          </p>
        </div>

        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Bugs
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center">
          <p className="text-sm font-semibold text-foreground">
            No Assigned Projects Available
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Bugs must be linked to an existing project you belong to. Ask an
            administrator to assign you to a project first.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <input type="hidden" name="projectId" value={selectedProjectId} />
          <input type="hidden" name="assignedToId" value={assignedToId} />

          {state.error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{state.error}</p>
            </div>
          )}

          {uploadNotice && (
            <div className="rounded-xl border border-warning/45 bg-warning/15 p-3.5 text-xs text-foreground">
              {uploadNotice}
            </div>
          )}

          <div>
            <label
              htmlFor="bug-title"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Bug Title
            </label>
            <input
              id="bug-title"
              name="title"
              type="text"
              required
              placeholder="Concise summary of the defect or regression"
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
            {state.fieldErrors?.title?.[0] && (
              <p className="mt-1 text-xs text-destructive">
                {state.fieldErrors.title[0]}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="bug-customer"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Customer
              </label>
              <div className="mt-1.5">
                <SearchableCustomerSelect
                  id="bug-customer"
                  name="customerId"
                  initialOptions={customers}
                  value={selectedCustomerId}
                  allowCreate={false}
                  placeholder="Select Customer..."
                  onChange={handleCustomerChange}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="bug-branch"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Branch{" "}
                <span className="text-muted-foreground/80">(Optional)</span>
              </label>
              <div className="mt-1.5">
                <SearchableBranchSelect
                  id="bug-branch"
                  name="branchId"
                  branches={customerBranches}
                  value={selectedBranchId}
                  disabled={!selectedCustomer || customerBranches.length === 0}
                  placeholder={
                    !selectedCustomer
                      ? "Select customer first"
                      : customerBranches.length === 0
                        ? "No active branches"
                        : "All customer branches"
                  }
                  onChange={handleBranchChange}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="bug-project"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Related Project
              </label>
              <div className="mt-1.5">
                <SearchableProjectSelect
                  id="bug-project"
                  options={filteredProjects}
                  value={selectedProjectId}
                  onChange={handleProjectChange}
                  placeholder="Search project..."
                  emptyLabel="Select a project"
                />
              </div>
              {state.fieldErrors?.projectId?.[0] && (
                <p className="mt-1 text-xs text-destructive">
                  {state.fieldErrors.projectId[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="bug-task"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Related Story / Task{" "}
                <span className="text-muted-foreground/80">(Optional)</span>
              </label>
              <select
                id="bug-task"
                name="taskId"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
              >
                <option value="">None / General Project Bug</option>
                {projectTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.issueKey} — {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="bug-assignee"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Assigned Member (Project Members)
              </label>
              <div className="mt-1.5">
                <SearchableEmployeeSelect
                  id="bug-assignee"
                  options={projectMembers}
                  value={assignedToId}
                  onChange={setAssignedToId}
                  placeholder="Search project member..."
                  emptyLabel="Unassigned"
                />
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Showing {projectMembers.length} member
                {projectMembers.length === 1 ? "" : "s"} in selected project.
              </p>
            </div>

            <div>
              <label
                htmlFor="bug-priority"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Priority
              </label>
              <select
                id="bug-priority"
                name="priority"
                defaultValue="MEDIUM"
                className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
              >
                {BUG_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bug-status"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Initial Status
              </label>
              <select
                id="bug-status"
                name="status"
                defaultValue="OPEN"
                className="mt-1.5 w-full rounded-xl border border-border bg-white px-3 py-2.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
              >
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="bug-progress"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Initial Progress Percentage
              </label>
              <span className="font-mono text-xs font-bold text-foreground">
                {progress}%
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <input
                id="bug-progress"
                type="range"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="flex-1 accent-primary"
              />
              <input
                name="progress"
                type="number"
                min={0}
                max={100}
                value={progress}
                onChange={(e) =>
                  setProgress(
                    Math.max(0, Math.min(100, Number(e.target.value) || 0))
                  )
                }
                className="w-20 rounded-xl border border-border bg-white px-3 py-2 text-center font-mono text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="bug-description"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Description
            </label>
            <textarea
              id="bug-description"
              name="description"
              rows={3}
              required
              placeholder="Explain what happens, affected screens/endpoints, and impact..."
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
              htmlFor="bug-repro"
              className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
            >
              Reproduction Steps
            </label>
            <textarea
              id="bug-repro"
              name="reproductionSteps"
              rows={3}
              placeholder={"1. Open ...\n2. Click ...\n3. Observe ..."}
              className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="bug-expected"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Expected Result
              </label>
              <textarea
                id="bug-expected"
                name="expectedResult"
                rows={3}
                placeholder="What should happen when working properly..."
                className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bug-actual"
                className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
              >
                Actual Result
              </label>
              <textarea
                id="bug-actual"
                name="actualResult"
                rows={3}
                placeholder="What actually occurred (error message, UI glitch, wrong data)..."
                className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* Attachments */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-foreground/85">
              Attachments{" "}
              <span className="text-muted-foreground/80">(Optional)</span>
            </label>
            {storageStatus.configured ? (
              <div className="mt-1.5 space-y-2 rounded-xl border border-dashed border-border bg-background p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Attach screenshots, logs, or recordings (max{" "}
                    {storageStatus.maxUploadMb} MB).
                  </p>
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
                      e.currentTarget.value = "";
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
                  >
                    <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Files
                  </button>
                </div>

                {queuedFiles.length > 0 && (
                  <ul className="divide-y divide-border rounded-lg border border-border bg-white">
                    {queuedFiles.map((file, idx) => (
                      <li
                        key={`${file.name}-${idx}`}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium text-foreground">
                          {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQueuedFiles((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          aria-label={`Remove ${file.name}`}
                          className="rounded p-1 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <p className="mt-1.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-muted-foreground">
                {storageStatus.message ??
                  "File storage is not configured; you can still create the bug."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
            <Link
              href={backHref}
              className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground/85 hover:bg-background"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating Bug...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Report Bug
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
