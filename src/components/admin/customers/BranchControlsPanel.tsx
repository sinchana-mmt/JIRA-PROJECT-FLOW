"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { CustomerStatus } from "@prisma/client";
import {
  Archive,
  Pencil,
  RotateCcw,
  Save,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  archiveCustomerBranchAction,
  reactivateCustomerBranchAction,
  updateCustomerBranchAction,
} from "@/app/actions/customers";

interface BranchControlsPanelProps {
  branch: {
    id: string;
    branchCode: string;
    name: string;
    address: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    contactPerson: string | null;
    email: string | null;
    phone: string | null;
    status: CustomerStatus;
    story: string | null;
  };
}

/**
 * Edit & Archive / Reactivate controls for Admin inside `/admin/customers/[id]/branches/[branchId]`.
 */
export function BranchControlsPanel({ branch }: BranchControlsPanelProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(branch.name);
  const [address, setAddress] = useState(branch.address ?? "");
  const [city, setCity] = useState(branch.city ?? "");
  const [stateVal, setStateVal] = useState(branch.state ?? "");
  const [country, setCountry] = useState(branch.country ?? "");
  const [contactPerson, setContactPerson] = useState(branch.contactPerson ?? "");
  const [email, setEmail] = useState(branch.email ?? "");
  const [phone, setPhone] = useState(branch.phone ?? "");
  const [status, setStatus] = useState<CustomerStatus>(branch.status);
  const [story, setStory] = useState(branch.story ?? "");
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSave = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateCustomerBranchAction({
        branchId: branch.id,
        name,
        address,
        city,
        state: stateVal,
        country,
        contactPerson,
        email,
        phone,
        status,
        story,
      });
      if (!res.success) {
        setFeedback({ type: "error", text: res.error ?? "Failed to update branch." });
        return;
      }
      setFeedback({ type: "success", text: `Updated ${branch.branchCode} (${name}).` });
      setEditing(false);
      router.refresh();
    });
  };

  const handleToggleStatus = () => {
    setFeedback(null);
    startTransition(async () => {
      const res =
        branch.status === "ACTIVE"
          ? await archiveCustomerBranchAction(branch.id)
          : await reactivateCustomerBranchAction(branch.id);
      if (!res.success) {
        setFeedback({ type: "error", text: res.error ?? "Failed to update status." });
        return;
      }
      setStatus(branch.status === "ACTIVE" ? "INACTIVE" : "ACTIVE");
      setFeedback({
        type: "success",
        text:
          branch.status === "ACTIVE"
            ? `${branch.branchCode} archived.`
            : `${branch.branchCode} reactivated.`,
      });
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEditing((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
        >
          {editing ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Close Editor
            </>
          ) : (
            <>
              <Pencil className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Edit Branch
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={handleToggleStatus}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
            branch.status === "ACTIVE"
              ? "border-warning/45 bg-warning/10 text-foreground hover:bg-warning/20"
              : "border-success/45 bg-success/10 text-success hover:bg-success/20"
          }`}
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : branch.status === "ACTIVE" ? (
            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {branch.status === "ACTIVE" ? "Archive Branch" : "Reactivate Branch"}
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.type === "error"
              ? "border-destructive/35 bg-destructive/10 text-destructive"
              : "border-success/35 bg-success/10 text-success"
          }`}
        >
          {feedback.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {editing && (
        <div className="rounded-2xl border border-accent/45 bg-white p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Branch Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CustomerStatus)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                State
              </label>
              <input
                type="text"
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Country
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Location Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Contact Person
              </label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Phone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Branch Story / Context
            </label>
            <textarea
              rows={3}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isPending || !name.trim()}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Save Branch
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
