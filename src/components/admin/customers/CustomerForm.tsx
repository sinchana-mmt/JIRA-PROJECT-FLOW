"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CustomerStatus } from "@prisma/client";
import {
  Building2,
  User,
  Mail,
  Phone,
  Briefcase,
  Globe,
  MapPin,
  FileText,
  GitBranch,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Save,
} from "lucide-react";
import {
  createCustomerAction,
  createInlineCustomerAction,
  updateCustomerAction,
  type CustomerFormState,
} from "@/app/actions/customers";
import type { CustomerSelectOption } from "@/lib/customers";
import type { BranchDraftInput } from "@/lib/validations/customer";

interface CustomerFormProps {
  mode: "create" | "edit";
  initialData?: {
    id: string;
    customerCode: string;
    name: string;
    contactPerson?: string | null;
    email: string;
    phone: string;
    industry: string;
    address: string;
    website?: string | null;
    notes: string;
    status: CustomerStatus;
  };
  onCreated?: (customer: CustomerSelectOption) => void;
  onCancel?: () => void;
  isModal?: boolean;
}

const INITIAL_STATE: CustomerFormState = {};

const createEmptyBranchDraft = (): BranchDraftInput => ({
  name: "",
  address: null,
  city: null,
  state: null,
  country: null,
  contactPerson: null,
  email: null,
  phone: null,
  status: "ACTIVE",
  story: null,
  subBranches: [],
});

function sanitizeBranchesDraft(
  branches: BranchDraftInput[]
): BranchDraftInput[] {
  return branches
    .filter((b) => b.name.trim().length > 0)
    .map((b) => ({
      ...b,
      subBranches: (b.subBranches ?? []).filter(
        (s) => s.name.trim().length > 0
      ),
    }));
}

/**
 * Shared Create / Edit Customer form:
 * - Company details on the left (Customer Name, Contact Person, Email, Phone, Industry, Website, Address, Status, Notes)
 * - Right-side Branches & Sub-Branches builder with location, contact, status, and Story on creation
 */
export function CustomerForm({
  mode,
  initialData,
  onCreated,
  onCancel,
  isModal = false,
}: CustomerFormProps) {
  const router = useRouter();
  const isEdit = mode === "edit";

  const [inlineName, setInlineName] = useState(initialData?.name ?? "");
  const [inlineContactPerson, setInlineContactPerson] = useState(
    initialData?.contactPerson ?? ""
  );
  const [inlineEmail, setInlineEmail] = useState(initialData?.email ?? "");
  const [inlinePhone, setInlinePhone] = useState(initialData?.phone ?? "");
  const [inlineIndustry, setInlineIndustry] = useState(
    initialData?.industry ?? ""
  );
  const [inlineWebsite, setInlineWebsite] = useState(
    initialData?.website ?? ""
  );
  const [inlineAddress, setInlineAddress] = useState(
    initialData?.address ?? ""
  );
  const [inlineNotes, setInlineNotes] = useState(initialData?.notes ?? "");
  const [inlineStatus, setInlineStatus] = useState<CustomerStatus>(
    initialData?.status ?? "ACTIVE"
  );
  const [branchesDraft, setBranchesDraft] = useState<BranchDraftInput[]>([]);
  const [selectedBranchIdx, setSelectedBranchIdx] = useState<number>(0);

  const [inlineState, setInlineState] = useState<CustomerFormState>({});
  const [inlinePending, setInlinePending] = useState(false);

  const [actionState, formAction, actionPending] = useActionState(
    async (prev: CustomerFormState, fd: FormData) => {
      const fn = isEdit ? updateCustomerAction : createCustomerAction;
      const res = await fn(prev, fd);
      if (res.success && !isEdit && res.createdCustomer) {
        if (onCreated) {
          onCreated(res.createdCustomer);
        } else {
          router.push(`/admin/customers/${res.createdCustomer.id}`);
        }
      } else if (res.success && isEdit) {
        router.refresh();
      }
      return res;
    },
    INITIAL_STATE
  );

  const state = onCreated && !isEdit ? inlineState : actionState;
  const isPending = onCreated && !isEdit ? inlinePending : actionPending;

  const handleInlineCreate = async () => {
    setInlineState({});
    setInlinePending(true);
    try {
      const res = await createInlineCustomerAction({
        name: inlineName,
        contactPerson: inlineContactPerson,
        email: inlineEmail,
        phone: inlinePhone,
        industry: inlineIndustry,
        address: inlineAddress,
        website: inlineWebsite,
        notes: inlineNotes,
        status: inlineStatus,
        branches: sanitizeBranchesDraft(branchesDraft),
      });
      setInlineState(res);
      if (res.success && res.createdCustomer && onCreated) {
        onCreated(res.createdCustomer);
      }
    } finally {
      setInlinePending(false);
    }
  };

  const addDraftBranch = () => {
    const next = [...branchesDraft, createEmptyBranchDraft()];
    setBranchesDraft(next);
    setSelectedBranchIdx(next.length - 1);
  };

  const updateDraftBranch = (
    idx: number,
    patch: Partial<BranchDraftInput>
  ) => {
    setBranchesDraft((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const removeDraftBranch = (idx: number) => {
    setBranchesDraft((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setSelectedBranchIdx((curr) =>
        Math.max(0, Math.min(curr, next.length - 1))
      );
      return next;
    });
  };

  const addDraftSubBranch = (branchIdx: number) => {
    setBranchesDraft((prev) =>
      prev.map((item, i) =>
        i === branchIdx
          ? {
              ...item,
              subBranches: [
                ...(item.subBranches ?? []),
                {
                  name: "",
                  address: null,
                  city: null,
                  state: null,
                  country: null,
                  contactPerson: null,
                  email: null,
                  phone: null,
                  status: "ACTIVE",
                  story: null,
                },
              ],
            }
          : item
      )
    );
  };

  const updateDraftSubBranch = (
    branchIdx: number,
    subIdx: number,
    patch: Partial<NonNullable<BranchDraftInput["subBranches"]>[number]>
  ) => {
    setBranchesDraft((prev) =>
      prev.map((item, i) =>
        i === branchIdx
          ? {
              ...item,
              subBranches: (item.subBranches ?? []).map((sub, j) =>
                j === subIdx ? { ...sub, ...patch } : sub
              ),
            }
          : item
      )
    );
  };

  const removeDraftSubBranch = (branchIdx: number, subIdx: number) => {
    setBranchesDraft((prev) =>
      prev.map((item, i) =>
        i === branchIdx
          ? {
              ...item,
              subBranches: (item.subBranches ?? []).filter(
                (_, j) => j !== subIdx
              ),
            }
          : item
      )
    );
  };

  const activeDraftBranch = branchesDraft[selectedBranchIdx] ?? null;

  const leftFormFields = (
    <div className="space-y-4">
      {isEdit && initialData && (
        <input type="hidden" name="customerId" value={initialData.id} />
      )}
      {!isEdit && (
        <input
          type="hidden"
          name="branchesJson"
          value={JSON.stringify(sanitizeBranchesDraft(branchesDraft))}
        />
      )}

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{state.error}</p>
        </div>
      )}

      {state.success && state.message && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-success/35 bg-success/12 p-3.5 text-xs text-success"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>{state.message}</p>
        </div>
      )}

      {/* Company Name + Contact Person */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="customer-name"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Customer / Company Name <span className="text-destructive">*</span>
          </label>
          <div className="relative mt-1.5">
            <Building2
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="customer-name"
              name="name"
              type="text"
              required
              defaultValue={
                onCreated && !isEdit ? undefined : initialData?.name ?? ""
              }
              value={onCreated && !isEdit ? inlineName : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlineName(e.target.value)
                  : undefined
              }
              placeholder="Acme Solutions Pvt Ltd"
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
            htmlFor="customer-contact"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Contact Person
          </label>
          <div className="relative mt-1.5">
            <User
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="customer-contact"
              name="contactPerson"
              type="text"
              defaultValue={
                onCreated && !isEdit
                  ? undefined
                  : initialData?.contactPerson ?? ""
              }
              value={onCreated && !isEdit ? inlineContactPerson : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlineContactPerson(e.target.value)
                  : undefined
              }
              placeholder="Primary account contact"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.contactPerson?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.contactPerson[0]}
            </p>
          )}
        </div>
      </div>

      {/* Email + Phone */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="customer-email"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Official Email <span className="text-destructive">*</span>
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="customer-email"
              name="email"
              type="email"
              required
              defaultValue={
                onCreated && !isEdit ? undefined : initialData?.email ?? ""
              }
              value={onCreated && !isEdit ? inlineEmail : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlineEmail(e.target.value)
                  : undefined
              }
              placeholder="contact@acmesolutions.com"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.email?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.email[0]}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-phone"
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
              id="customer-phone"
              name="phone"
              type="tel"
              defaultValue={
                onCreated && !isEdit ? undefined : initialData?.phone ?? ""
              }
              value={onCreated && !isEdit ? inlinePhone : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlinePhone(e.target.value)
                  : undefined
              }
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

      {/* Industry + Website + Status */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="customer-industry"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Industry
          </label>
          <div className="relative mt-1.5">
            <Briefcase
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="customer-industry"
              name="industry"
              type="text"
              defaultValue={
                onCreated && !isEdit ? undefined : initialData?.industry ?? ""
              }
              value={onCreated && !isEdit ? inlineIndustry : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlineIndustry(e.target.value)
                  : undefined
              }
              placeholder="FinTech / Manufacturing"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.industry?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.industry[0]}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-website"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Website
          </label>
          <div className="relative mt-1.5">
            <Globe
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              id="customer-website"
              name="website"
              type="url"
              defaultValue={
                onCreated && !isEdit ? undefined : initialData?.website ?? ""
              }
              value={onCreated && !isEdit ? inlineWebsite : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlineWebsite(e.target.value)
                  : undefined
              }
              placeholder="https://acmesolutions.com"
              className="w-full rounded-xl border border-border bg-white py-2.5 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.website?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.website[0]}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-status"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Customer Status
          </label>
          <select
            id="customer-status"
            name="status"
            defaultValue={
              onCreated && !isEdit ? undefined : initialData?.status ?? "ACTIVE"
            }
            value={onCreated && !isEdit ? inlineStatus : undefined}
            onChange={
              onCreated && !isEdit
                ? (e) => setInlineStatus(e.target.value as CustomerStatus)
                : undefined
            }
            className="mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
          >
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      {/* Address + Notes */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="customer-address"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Company Address
          </label>
          <div className="relative mt-1.5">
            <MapPin
              className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-muted-foreground/80"
              aria-hidden="true"
            />
            <textarea
              id="customer-address"
              name="address"
              rows={2}
              defaultValue={
                onCreated && !isEdit ? undefined : initialData?.address ?? ""
              }
              value={onCreated && !isEdit ? inlineAddress : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlineAddress(e.target.value)
                  : undefined
              }
              placeholder="Street, city, state, postal code"
              className="w-full rounded-xl border border-border bg-white py-2 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.address?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.address[0]}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-notes"
            className="block text-xs font-semibold uppercase tracking-wide text-foreground/85"
          >
            Additional Notes
          </label>
          <div className="relative mt-1.5">
            <FileText
              className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-muted-foreground/80"
              aria-hidden="true"
            />
            <textarea
              id="customer-notes"
              name="notes"
              rows={2}
              defaultValue={
                onCreated && !isEdit ? undefined : initialData?.notes ?? ""
              }
              value={onCreated && !isEdit ? inlineNotes : undefined}
              onChange={
                onCreated && !isEdit
                  ? (e) => setInlineNotes(e.target.value)
                  : undefined
              }
              placeholder="Account notes or billing context..."
              className="w-full rounded-xl border border-border bg-white py-2 pr-3.5 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          {state.fieldErrors?.notes?.[0] && (
            <p className="mt-1 text-xs text-destructive">
              {state.fieldErrors.notes[0]}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const rightBranchesPanel = !isEdit ? (
    <div className="rounded-2xl border border-border bg-background/60 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
        <div className="flex items-center gap-1.5">
          <GitBranch className="h-4 w-4 text-accent" aria-hidden="true" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-foreground">
            Branches &amp; Locations
          </h3>
        </div>
        <button
          type="button"
          onClick={addDraftBranch}
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground hover:border-accent/60 hover:bg-secondary"
        >
          <Plus className="h-3 w-3 text-accent" aria-hidden="true" />
          Add Branch
        </button>
      </div>

      {state.fieldErrors?.branches && state.fieldErrors.branches.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 p-2.5 text-xs text-destructive space-y-1"
        >
          {state.fieldErrors.branches.map((msg, i) => (
            <p key={i}>{msg}</p>
          ))}
        </div>
      )}

      {branchesDraft.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          Optional: add physical office branches (e.g., Bengaluru, Chennai) with
          city, state, contact info, and story.
        </p>
      ) : (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="draft-branch-select"
              className="block text-[11px] font-semibold text-muted-foreground"
            >
              Select Branch ({branchesDraft.length})
            </label>
            <div className="mt-1 flex items-center gap-2">
              <select
                id="draft-branch-select"
                value={selectedBranchIdx}
                onChange={(e) => setSelectedBranchIdx(Number(e.target.value))}
                className="flex-1 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
              >
                {branchesDraft.map((b, i) => (
                  <option key={i} value={i}>
                    {b.name.trim() || `Branch ${i + 1}`}
                    {b.city ? ` (${b.city})` : ""}
                  </option>
                ))}
              </select>
              {activeDraftBranch && (
                <button
                  type="button"
                  onClick={() => removeDraftBranch(selectedBranchIdx)}
                  aria-label="Remove selected branch"
                  className="rounded-lg border border-border bg-white p-1.5 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {activeDraftBranch && (
            <div className="rounded-xl border border-border bg-white p-3 space-y-2.5">
              <input
                type="text"
                value={activeDraftBranch.name}
                onChange={(e) =>
                  updateDraftBranch(selectedBranchIdx, { name: e.target.value })
                }
                placeholder="Branch name * (e.g. Bengaluru Office)"
                className="w-full rounded-lg border border-border bg-background/50 px-3 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={activeDraftBranch.city ?? ""}
                  onChange={(e) =>
                    updateDraftBranch(selectedBranchIdx, {
                      city: e.target.value || null,
                    })
                  }
                  placeholder="City"
                  className="w-full rounded-lg border border-border bg-background/50 px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={activeDraftBranch.state ?? ""}
                  onChange={(e) =>
                    updateDraftBranch(selectedBranchIdx, {
                      state: e.target.value || null,
                    })
                  }
                  placeholder="State"
                  className="w-full rounded-lg border border-border bg-background/50 px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={activeDraftBranch.country ?? ""}
                  onChange={(e) =>
                    updateDraftBranch(selectedBranchIdx, {
                      country: e.target.value || null,
                    })
                  }
                  placeholder="Country"
                  className="w-full rounded-lg border border-border bg-background/50 px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>

              <input
                type="text"
                value={activeDraftBranch.address ?? ""}
                onChange={(e) =>
                  updateDraftBranch(selectedBranchIdx, {
                    address: e.target.value || null,
                  })
                }
                placeholder="Branch street / location address"
                className="w-full rounded-lg border border-border bg-background/50 px-3 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={activeDraftBranch.contactPerson ?? ""}
                  onChange={(e) =>
                    updateDraftBranch(selectedBranchIdx, {
                      contactPerson: e.target.value || null,
                    })
                  }
                  placeholder="Branch contact"
                  className="w-full rounded-lg border border-border bg-background/50 px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
                />
                <input
                  type="email"
                  value={activeDraftBranch.email ?? ""}
                  onChange={(e) =>
                    updateDraftBranch(selectedBranchIdx, {
                      email: e.target.value || null,
                    })
                  }
                  placeholder="Branch email"
                  className="w-full rounded-lg border border-border bg-background/50 px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
                />
                <input
                  type="tel"
                  value={activeDraftBranch.phone ?? ""}
                  onChange={(e) =>
                    updateDraftBranch(selectedBranchIdx, {
                      phone: e.target.value || null,
                    })
                  }
                  placeholder="Branch phone"
                  className="w-full rounded-lg border border-border bg-background/50 px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>

              <textarea
                rows={2}
                value={activeDraftBranch.story ?? ""}
                onChange={(e) =>
                  updateDraftBranch(selectedBranchIdx, {
                    story: e.target.value || null,
                  })
                }
                placeholder="Branch story / notes..."
                className="w-full rounded-lg border border-border bg-background/50 px-3 py-1.5 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
              />

              <div className="border-t border-border pt-2 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Sub-Branches ({activeDraftBranch.subBranches?.length ?? 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => addDraftSubBranch(selectedBranchIdx)}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-secondary"
                  >
                    <Plus className="h-2.5 w-2.5 text-accent" aria-hidden="true" />
                    Sub-Branch
                  </button>
                </div>

                {(activeDraftBranch.subBranches ?? []).map((sub, subIdx) => (
                  <div
                    key={subIdx}
                    className="rounded-lg border border-border bg-background/50 p-2 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={sub.name}
                        onChange={(e) =>
                          updateDraftSubBranch(selectedBranchIdx, subIdx, {
                            name: e.target.value,
                          })
                        }
                        placeholder="Sub-branch name"
                        className="flex-1 rounded-md border border-border bg-white px-2.5 py-1 text-xs text-foreground focus:border-accent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          removeDraftSubBranch(selectedBranchIdx, subIdx)
                        }
                        aria-label="Remove sub-branch"
                        className="p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={sub.story ?? ""}
                      onChange={(e) =>
                        updateDraftSubBranch(selectedBranchIdx, subIdx, {
                          story: e.target.value || null,
                        })
                      }
                      placeholder="Sub-branch story..."
                      className="w-full rounded-md border border-border bg-white px-2.5 py-1 text-xs text-foreground focus:border-accent focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  ) : null;

  const footerActions = (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
      {onCancel ? (
        <button
          type="button"
          disabled={isPending}
          onClick={onCancel}
          className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          Cancel
        </button>
      ) : (
        <Link
          href={
            isEdit && initialData
              ? `/admin/customers/${initialData.id}`
              : "/admin/customers"
          }
          className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          Cancel
        </Link>
      )}

      {onCreated && !isEdit ? (
        <button
          type="button"
          disabled={isPending}
          onClick={handleInlineCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          Create Customer
        </button>
      ) : (
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          {isEdit ? "Save Changes" : "Create Customer"}
        </button>
      )}
    </div>
  );

  const formInner = (
    <div className="space-y-5">
      {isEdit ? (
        leftFormFields
      ) : (
        <div
          className={
            isModal ? "space-y-4" : "grid grid-cols-1 gap-6 lg:grid-cols-12"
          }
        >
          <div className={isModal ? "" : "lg:col-span-7"}>{leftFormFields}</div>
          <div className={isModal ? "" : "lg:col-span-5"}>
            {rightBranchesPanel}
          </div>
        </div>
      )}
      {footerActions}
    </div>
  );

  if (isModal) {
    return onCreated && !isEdit ? (
      formInner
    ) : (
      <form action={formAction} noValidate>
        {formInner}
      </form>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {isEdit
              ? `Edit Customer · ${initialData?.customerCode ?? ""}`
              : "Create New Customer"}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isEdit
              ? "Update customer company details, primary contact, website, and status."
              : "Register a customer company on the left and configure branches & locations on the right."}
          </p>
        </div>

        <Link
          href={
            isEdit && initialData
              ? `/admin/customers/${initialData.id}`
              : "/admin/customers"
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </Link>
      </div>

      <form action={formAction} noValidate>
        {formInner}
      </form>
    </div>
  );
}
