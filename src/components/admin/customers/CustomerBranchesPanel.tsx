"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CustomerStatus } from "@prisma/client";
import {
  GitBranch,
  Plus,
  ChevronDown,
  ChevronUp,
  Pencil,
  Archive,
  RotateCcw,
  FolderKanban,
  CheckSquare,
  AlertOctagon,
  MapPin,
  User,
  Mail,
  Phone,
  Loader2,
  X,
  BookOpen,
  ExternalLink,
} from "lucide-react";
import type { CustomerBranchNode } from "@/lib/customers";
import {
  archiveCustomerBranchAction,
  createCustomerBranchAction,
  reactivateCustomerBranchAction,
  updateCustomerBranchAction,
} from "@/app/actions/customers";
import { CustomerStatusBadge } from "@/components/admin/customers/CustomerArchiveButton";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";
import { TaskStatusBadge } from "@/components/admin/tasks/TaskBadges";

interface CustomerBranchesPanelProps {
  customerId: string;
  customerName: string;
  branches: CustomerBranchNode[];
  readOnly?: boolean;
  routePrefix?: "/admin" | "/employee";
}

interface BranchEditorDraft {
  id?: string;
  parentBranchId: string | null;
  parentName?: string;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  contactPerson: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  story: string;
}

const EMPTY_DRAFT = (
  parentBranchId: string | null = null,
  parentName?: string
): BranchEditorDraft => ({
  parentBranchId,
  parentName,
  name: "",
  address: "",
  city: "",
  state: "",
  country: "",
  contactPerson: "",
  email: "",
  phone: "",
  status: "ACTIVE",
  story: "",
});

/**
 * Shared Branches & Locations panel for Admin Customer Dashboard (full CRUD + archive)
 * and Employee Customer Dashboard (read-only view of permitted branches & links).
 */
export function CustomerBranchesPanel({
  customerId,
  customerName,
  branches,
  readOnly = false,
  routePrefix = "/admin",
}: CustomerBranchesPanelProps) {
  const router = useRouter();
  const [selectedBranchId, setSelectedBranchId] = useState<string>("all");
  const [selectedSubBranchId, setSelectedSubBranchId] = useState<string>("all");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState<BranchEditorDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeBranch =
    selectedBranchId === "all"
      ? null
      : branches.find((b) => b.id === selectedBranchId) ?? null;

  const availableSubBranches = activeBranch ? activeBranch.subBranches : [];
  const visibleBranches = activeBranch ? [activeBranch] : branches;

  const handleBranchFilterChange = (nextId: string) => {
    setSelectedBranchId(nextId);
    setSelectedSubBranchId("all");
    if (nextId !== "all") {
      setExpandedIds((prev) => ({ ...prev, [nextId]: true }));
    }
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    setError(null);
    startTransition(async () => {
      if (draft.id) {
        const res = await updateCustomerBranchAction({
          branchId: draft.id,
          name: draft.name,
          address: draft.address,
          city: draft.city,
          state: draft.state,
          country: draft.country,
          contactPerson: draft.contactPerson,
          email: draft.email,
          phone: draft.phone,
          status: draft.status,
          story: draft.story,
        });
        if (!res.success) {
          setError(res.error ?? "Unable to update branch.");
          return;
        }
      } else {
        const res = await createCustomerBranchAction({
          customerId,
          parentBranchId: draft.parentBranchId,
          name: draft.name,
          address: draft.address,
          city: draft.city,
          state: draft.state,
          country: draft.country,
          contactPerson: draft.contactPerson,
          email: draft.email,
          phone: draft.phone,
          status: draft.status,
          story: draft.story,
        });
        if (!res.success) {
          setError(res.error ?? "Unable to create branch.");
          return;
        }
        if (draft.parentBranchId) {
          setExpandedIds((prev) => ({
            ...prev,
            [draft.parentBranchId!]: true,
          }));
        }
      }
      setDraft(null);
      router.refresh();
    });
  };

  const handleToggleStatus = (branch: CustomerBranchNode) => {
    setError(null);
    startTransition(async () => {
      const res =
        branch.status === "ACTIVE"
          ? await archiveCustomerBranchAction(branch.id)
          : await reactivateCustomerBranchAction(branch.id);
      if (!res.success) {
        setError(res.error ?? "Unable to update branch status.");
        return;
      }
      router.refresh();
    });
  };

  const formatLoc = (node: CustomerBranchNode) => {
    const parts = [node.city, node.state, node.country]
      .map((s) => s?.trim())
      .filter((s): s is string => Boolean(s));
    return parts.join(", ");
  };

  const renderAssociations = (node: CustomerBranchNode) => {
    if (
      node.projects.length === 0 &&
      node.tasks.length === 0 &&
      node.issues.length === 0
    ) {
      return (
        <p className="text-[11px] text-muted-foreground/80">
          No projects, tasks, or issues linked to this branch yet.
        </p>
      );
    }

    return (
      <div className="space-y-2 pt-1">
        {node.projects.length > 0 && (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <FolderKanban className="h-3 w-3 text-accent" aria-hidden="true" />
              Projects ({node.projects.length})
            </span>
            <ul className="space-y-1">
              {node.projects.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-white px-2.5 py-1.5 text-xs"
                >
                  <Link
                    href={`${routePrefix}/projects/${p.id}`}
                    className="truncate font-semibold text-foreground hover:text-accent"
                  >
                    {p.name}
                  </Link>
                  <ProjectStatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {node.tasks.length > 0 && (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <CheckSquare className="h-3 w-3 text-accent" aria-hidden="true" />
              Tasks ({node.tasks.length})
            </span>
            <ul className="space-y-1">
              {node.tasks.slice(0, 5).map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-white px-2.5 py-1.5 text-xs"
                >
                  <Link
                    href={`${routePrefix}/tasks/${t.id}`}
                    className="min-w-0 truncate font-medium text-foreground hover:text-accent"
                  >
                    <span className="mr-1.5 font-mono text-[10px] font-bold text-muted-foreground">
                      {t.issueKey}
                    </span>
                    {t.title}
                  </Link>
                  <TaskStatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {node.issues.length > 0 && (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <AlertOctagon
                className="h-3 w-3 text-accent"
                aria-hidden="true"
              />
              Issues / Tickets / Bugs ({node.issues.length})
            </span>
            <ul className="space-y-1">
              {node.issues.slice(0, 5).map((issue) => (
                <li
                  key={issue.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-white px-2.5 py-1.5 text-xs"
                >
                  <Link
                    href={`${routePrefix}/issues/${issue.ticketKey ?? issue.id}`}
                    className="min-w-0 truncate font-medium text-foreground hover:text-accent"
                  >
                    <span className="mr-1.5 font-mono text-[10px] font-bold text-muted-foreground">
                      {issue.ticketKey ?? issue.kind}
                    </span>
                    {issue.title}
                  </Link>
                  <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                    {issue.status.replaceAll("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
          <h3 className="text-base font-bold text-foreground">
            Branches ({branches.length})
          </h3>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setDraft(EMPTY_DRAFT(null));
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Create Branch
          </button>
        )}
      </div>

      {/* Quick Filter Dropdowns */}
      {branches.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="customer-branch-dropdown"
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Filter Branch
            </label>
            <select
              id="customer-branch-dropdown"
              value={selectedBranchId}
              onChange={(e) => handleBranchFilterChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:bg-white focus:outline-none"
            >
              <option value="all">All Branches ({branches.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.branchCode} · {b.name}
                  {b.city ? ` (${b.city})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="customer-subbranch-dropdown"
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Sub-Branch
            </label>
            <select
              id="customer-subbranch-dropdown"
              value={selectedSubBranchId}
              disabled={!activeBranch || availableSubBranches.length === 0}
              onChange={(e) => setSelectedSubBranchId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:bg-white focus:outline-none disabled:opacity-55"
            >
              <option value="all">
                {activeBranch
                  ? `All Sub-Branches (${availableSubBranches.length})`
                  : "Select a Branch first"}
              </option>
              {availableSubBranches.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.branchCode} · {sub.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {/* Create / Edit Branch Form */}
      {!readOnly && draft && (
        <div className="rounded-xl border border-accent/45 bg-secondary/45 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">
              {draft.id
                ? "Edit Branch Details"
                : draft.parentBranchId
                  ? `New Sub-Branch under "${draft.parentName}"`
                  : `New Branch for ${customerName}`}
            </span>
            <button
              type="button"
              onClick={() => setDraft(null)}
              aria-label="Close branch form"
              className="rounded-lg p-1 text-muted-foreground hover:bg-white hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Branch Name *
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) =>
                  setDraft((prev) =>
                    prev ? { ...prev, name: e.target.value } : null
                  )
                }
                placeholder="e.g. Bengaluru Branch"
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </label>
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft((prev) =>
                    prev
                      ? { ...prev, status: e.target.value as CustomerStatus }
                      : null
                  )
                }
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={draft.city}
              onChange={(e) =>
                setDraft((prev) =>
                  prev ? { ...prev, city: e.target.value } : null
                )
              }
              placeholder="City (e.g. Bengaluru)"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
            />
            <input
              type="text"
              value={draft.state}
              onChange={(e) =>
                setDraft((prev) =>
                  prev ? { ...prev, state: e.target.value } : null
                )
              }
              placeholder="State"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
            />
            <input
              type="text"
              value={draft.country}
              onChange={(e) =>
                setDraft((prev) =>
                  prev ? { ...prev, country: e.target.value } : null
                )
              }
              placeholder="Country"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
            />
          </div>

          <input
            type="text"
            value={draft.address}
            onChange={(e) =>
              setDraft((prev) =>
                prev ? { ...prev, address: e.target.value } : null
              )
            }
            placeholder="Street / Physical Location Address"
            className="w-full rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={draft.contactPerson}
              onChange={(e) =>
                setDraft((prev) =>
                  prev ? { ...prev, contactPerson: e.target.value } : null
                )
              }
              placeholder="Branch Contact Person"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
            />
            <input
              type="email"
              value={draft.email}
              onChange={(e) =>
                setDraft((prev) =>
                  prev ? { ...prev, email: e.target.value } : null
                )
              }
              placeholder="Branch Email"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
            />
            <input
              type="tel"
              value={draft.phone}
              onChange={(e) =>
                setDraft((prev) =>
                  prev ? { ...prev, phone: e.target.value } : null
                )
              }
              placeholder="Branch Phone"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none"
            />
          </div>

          <textarea
            rows={2}
            value={draft.story}
            onChange={(e) =>
              setDraft((prev) =>
                prev ? { ...prev, story: e.target.value } : null
              )
            }
            placeholder={`Branch story / background with respect to ${customerName}...`}
            className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => setDraft(null)}
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isPending || !draft.name.trim()}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              Save Branch
            </button>
          </div>
        </div>
      )}

      {/* Branches Accordion & Clickable Details Cards */}
      {branches.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
          No branches configured yet for {customerName}.{" "}
          {!readOnly && "Create a branch to organize projects by physical location."}
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleBranches.map((branch) => {
            const isExpanded =
              expandedIds[branch.id] ??
              (selectedBranchId === branch.id || branches.length === 1);

            const filteredSubs =
              selectedSubBranchId !== "all" && selectedBranchId === branch.id
                ? branch.subBranches.filter((s) => s.id === selectedSubBranchId)
                : branch.subBranches;

            const locationLabel = formatLoc(branch);
            const branchHref = `${routePrefix}/customers/${customerId}/branches/${branch.id}`;

            return (
              <div
                key={branch.id}
                className="overflow-hidden rounded-xl border border-border bg-background/50"
              >
                <div className="flex items-start justify-between gap-2 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={`Toggle details for ${branch.name}`}
                        onClick={() =>
                          setExpandedIds((prev) => ({
                            ...prev,
                            [branch.id]: !isExpanded,
                          }))
                        }
                        className="rounded-md p-0.5 text-muted-foreground hover:bg-white hover:text-foreground"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      <span className="rounded border border-accent/40 bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                        {branch.branchCode}
                      </span>

                      <Link
                        href={branchHref}
                        className="inline-flex items-center gap-1 truncate text-xs font-bold text-foreground hover:text-accent"
                      >
                        <span>{branch.name}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
                      </Link>

                      <CustomerStatusBadge status={branch.status} />
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-6 text-[11px] text-muted-foreground">
                      {locationLabel && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-accent" aria-hidden="true" />
                          {locationLabel}
                        </span>
                      )}
                      {branch.contactPerson && (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3" aria-hidden="true" />
                          {branch.contactPerson}
                        </span>
                      )}
                      <span>{branch.projects.length} projects</span>
                      <span>{branch.tasks.length} tasks</span>
                      {branch.issues.length > 0 && (
                        <span>{branch.issues.length} issues</span>
                      )}
                    </div>
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Add Sub-Branch"
                        aria-label={`Add sub-branch under ${branch.name}`}
                        onClick={() => {
                          setError(null);
                          setDraft(EMPTY_DRAFT(branch.id, branch.name));
                        }}
                        className="rounded-lg border border-border bg-white p-1 text-muted-foreground hover:border-accent/60 hover:text-foreground"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title="Edit Branch"
                        aria-label={`Edit ${branch.name}`}
                        onClick={() =>
                          setDraft({
                            id: branch.id,
                            parentBranchId: branch.parentBranchId,
                            name: branch.name,
                            address: branch.address ?? "",
                            city: branch.city ?? "",
                            state: branch.state ?? "",
                            country: branch.country ?? "",
                            contactPerson: branch.contactPerson ?? "",
                            email: branch.email ?? "",
                            phone: branch.phone ?? "",
                            status: branch.status,
                            story: branch.story ?? "",
                          })
                        }
                        className="rounded-lg border border-border bg-white p-1 text-muted-foreground hover:border-accent/60 hover:text-foreground"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        title={
                          branch.status === "ACTIVE"
                            ? "Archive Branch"
                            : "Reactivate Branch"
                        }
                        aria-label={
                          branch.status === "ACTIVE"
                            ? `Archive ${branch.name}`
                            : `Reactivate ${branch.name}`
                        }
                        onClick={() => handleToggleStatus(branch)}
                        className="rounded-lg border border-border bg-white p-1 text-muted-foreground hover:border-warning/60 hover:text-foreground"
                      >
                        {branch.status === "ACTIVE" ? (
                          <Archive className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <RotateCcw className="h-3 w-3 text-success" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <div className="space-y-3 border-t border-border bg-white/75 p-3.5 text-xs">
                    {/* Location & Contact grid */}
                    {(branch.address ||
                      branch.email ||
                      branch.phone ||
                      branch.contactPerson) && (
                      <div className="grid grid-cols-1 gap-2 rounded-xl border border-border/80 bg-background/60 p-2.5 text-[11px] sm:grid-cols-2">
                        {branch.address && (
                          <div className="flex items-start gap-1.5 text-foreground/85 sm:col-span-2">
                            <MapPin
                              className="mt-0.5 h-3 w-3 shrink-0 text-accent"
                              aria-hidden="true"
                            />
                            <span>{branch.address}</span>
                          </div>
                        )}
                        {branch.email && (
                          <div className="flex items-center gap-1.5 text-foreground/85 truncate">
                            <Mail
                              className="h-3 w-3 shrink-0 text-accent"
                              aria-hidden="true"
                            />
                            <span className="truncate">{branch.email}</span>
                          </div>
                        )}
                        {branch.phone && (
                          <div className="flex items-center gap-1.5 text-foreground/85">
                            <Phone
                              className="h-3 w-3 shrink-0 text-accent"
                              aria-hidden="true"
                            />
                            <span>{branch.phone}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Branch Story */}
                    {branch.story && (
                      <div className="rounded-xl border border-border/80 bg-background/60 p-3">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          <BookOpen
                            className="h-3 w-3 text-accent"
                            aria-hidden="true"
                          />
                          Company Story · {branch.name}
                        </span>
                        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-foreground/90">
                          {branch.story}
                        </p>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <Link
                        href={branchHref}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-accent/60 hover:text-accent"
                      >
                        Open Branch Dashboard
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>

                    {renderAssociations(branch)}

                    {/* Nested Sub-Branches */}
                    {filteredSubs.length > 0 && (
                      <div className="space-y-2 border-l-2 border-accent/45 pl-3">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Sub-Branches ({filteredSubs.length})
                        </p>
                        {filteredSubs.map((sub) => (
                          <div
                            key={sub.id}
                            className="rounded-xl border border-border bg-background/60 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                href={`${routePrefix}/customers/${customerId}/branches/${sub.id}`}
                                className="inline-flex items-center gap-1.5 font-bold text-foreground hover:text-accent"
                              >
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  {sub.branchCode}
                                </span>
                                <span>{sub.name}</span>
                              </Link>
                              {!readOnly && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    title="Edit Sub-Branch"
                                    aria-label={`Edit ${sub.name}`}
                                    onClick={() =>
                                      setDraft({
                                        id: sub.id,
                                        parentBranchId: sub.parentBranchId,
                                        name: sub.name,
                                        address: sub.address ?? "",
                                        city: sub.city ?? "",
                                        state: sub.state ?? "",
                                        country: sub.country ?? "",
                                        contactPerson: sub.contactPerson ?? "",
                                        email: sub.email ?? "",
                                        phone: sub.phone ?? "",
                                        status: sub.status,
                                        story: sub.story ?? "",
                                      })
                                    }
                                    className="rounded-md border border-border bg-white p-1 text-muted-foreground hover:text-foreground"
                                  >
                                    <Pencil className="h-3 w-3" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    title={
                                      sub.status === "ACTIVE"
                                        ? "Archive Sub-Branch"
                                        : "Reactivate Sub-Branch"
                                    }
                                    onClick={() => handleToggleStatus(sub)}
                                    className="rounded-md border border-border bg-white p-1 text-muted-foreground hover:text-foreground"
                                  >
                                    {sub.status === "ACTIVE" ? (
                                      <Archive className="h-3 w-3" aria-hidden="true" />
                                    ) : (
                                      <RotateCcw className="h-3 w-3 text-success" aria-hidden="true" />
                                    )}
                                  </button>
                                </div>
                              )}
                            </div>

                            {sub.story && (
                              <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
                                {sub.story}
                              </p>
                            )}

                            {renderAssociations(sub)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
