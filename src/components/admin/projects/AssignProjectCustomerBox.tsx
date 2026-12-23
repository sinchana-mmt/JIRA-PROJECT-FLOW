"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2, CheckCircle2 } from "lucide-react";
import type { CustomerSelectOption } from "@/lib/customers";
import { assignProjectCustomerAction } from "@/app/actions/projects";
import { SearchableCustomerSelect } from "@/components/admin/projects/SearchableCustomerSelect";

interface AssignProjectCustomerBoxProps {
  projectId: string;
  customers: CustomerSelectOption[];
}

/**
 * Safely links an existing legacy project (with null customerId) to an active
 * registered customer and optional branch without altering historical tasks or comments.
 */
export function AssignProjectCustomerBox({
  projectId,
  customers,
}: AssignProjectCustomerBoxProps) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId]
  );

  const branches = useMemo(
    () =>
      (selectedCustomer?.branches ?? []).filter((b) => b.status === "ACTIVE"),
    [selectedCustomer]
  );

  const handleAssign = () => {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const res = await assignProjectCustomerAction(
        projectId,
        customerId,
        branchId || undefined
      );
      if (!res.success) {
        setError(res.error ?? "Unable to link customer.");
        return;
      }
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <div className="mt-4 rounded-xl border border-warning/45 bg-warning/10 p-3.5 text-xs">
      <div className="flex items-center gap-1.5 font-semibold text-foreground">
        <Building2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        <span>No Customer Associated (Legacy Project)</span>
      </div>
      <p className="mt-1 text-muted-foreground">
        Select an existing customer and optional branch (or create a customer) to
        associate this project without affecting its historical tasks or activity.
      </p>

      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex-1 max-w-sm">
          <SearchableCustomerSelect
            initialOptions={customers}
            value={customerId}
            onChange={(nextId) => {
              setCustomerId(nextId);
              setBranchId("");
            }}
            placeholder="Select Customer..."
            id="legacy-project-customer"
            name=""
          />
        </div>
        {selectedCustomer && branches.length > 0 && (
          <select
            aria-label="Select Branch"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
          >
            <option value="">Company-wide / All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.branchCode} · {b.name}
                {b.city ? ` (${b.city})` : ""}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          disabled={isPending || !customerId}
          onClick={handleAssign}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {isPending && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          )}
          Link Customer
        </button>
      </div>

      {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
      {saved && (
        <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-success">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Customer associated with this project.
        </p>
      )}
    </div>
  );
}
