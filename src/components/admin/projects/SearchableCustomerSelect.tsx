"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown, Plus, Search, X } from "lucide-react";
import type { CustomerSelectOption } from "@/lib/customers";
import { CustomerForm } from "@/components/admin/customers/CustomerForm";

interface SearchableCustomerSelectProps {
  initialOptions: CustomerSelectOption[];
  value: string;
  onChange: (value: string) => void;
  onCustomerCreated?: (created: CustomerSelectOption) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  allowCreate?: boolean;
}

function matchesSearch(option: CustomerSelectOption, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    option.name.toLowerCase().includes(q) ||
    option.customerCode.toLowerCase().includes(q) ||
    (option.contactPerson ?? "").toLowerCase().includes(q) ||
    option.email.toLowerCase().includes(q)
  );
}

/**
 * Searchable single-select dropdown for picking a Customer inside Project forms,
 * with inline `+ Create New Customer` modal that auto-selects the created record
 * without losing entered project fields.
 */
export function SearchableCustomerSelect({
  initialOptions,
  value,
  onChange,
  onCustomerCreated,
  name = "customerId",
  id = "project-customer",
  placeholder = "Select Customer...",
  disabled = false,
  allowCreate = true,
}: SearchableCustomerSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [addedOptions, setAddedOptions] = useState<CustomerSelectOption[]>([]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const options = useMemo(() => {
    const merged = new Map<string, CustomerSelectOption>();
    for (const opt of initialOptions) merged.set(opt.id, opt);
    for (const opt of addedOptions) {
      if (!merged.has(opt.id)) merged.set(opt.id, opt);
    }
    return Array.from(merged.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [initialOptions, addedOptions]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setModalOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const selected = useMemo(
    () => options.find((opt) => opt.id === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(
    () => options.filter((opt) => matchesSearch(opt, query)),
    [options, query]
  );

  return (
    <div ref={containerRef} className="relative">
      {name && <input type="hidden" name={name} value={value} />}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev);
            setQuery("");
          }
        }}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-left text-sm text-foreground transition-colors hover:border-accent/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Building2
            className="h-4 w-4 shrink-0 text-muted-foreground/80"
            aria-hidden="true"
          />
          {selected ? (
            <span className="truncate">
              <span className="font-semibold text-foreground">
                {selected.name}
              </span>
              <span className="ml-2 rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                {selected.customerCode}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground/80">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-muted-foreground/80"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-40 mt-1.5 w-full overflow-hidden rounded-xl border border-border bg-white shadow-xl shadow-primary/10"
        >
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by customer name or ID..."
                className="w-full rounded-lg border border-border bg-background py-1.5 pr-7 pl-8 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground/80 hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <ul className="max-h-56 overflow-y-auto p-1 text-xs">
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-muted-foreground">
                No matching customers found.
              </li>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <li key={opt.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.id);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        isSelected
                          ? "bg-secondary font-semibold text-foreground"
                          : "text-foreground/85 hover:bg-background"
                      }`}
                    >
                      <span className="min-w-0 truncate">
                        <span className="block truncate font-semibold">
                          {opt.name}
                        </span>
                        <span className="block truncate text-[10px] text-muted-foreground">
                          {opt.customerCode} · {opt.email}
                          {opt.status === "INACTIVE" ? " (Inactive)" : ""}
                        </span>
                      </span>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-accent"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>

          {allowCreate && (
            <div className="border-t border-border bg-background/60 p-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setModalOpen(true);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-accent/45 bg-secondary px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-secondary/80"
              >
                <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Create New Customer
              </button>
            </div>
          )}
        </div>
      )}

      {allowCreate && modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inline-create-customer-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-background px-6 py-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
                <h2
                  id="inline-create-customer-title"
                  className="text-base font-bold text-foreground"
                >
                  Create New Customer
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-border bg-white p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto p-6">
              <CustomerForm
                mode="create"
                isModal
                onCancel={() => setModalOpen(false)}
                onCreated={(created) => {
                  setAddedOptions((prev) =>
                    prev.some((p) => p.id === created.id)
                      ? prev
                      : [...prev, created]
                  );
                  onCustomerCreated?.(created);
                  onChange(created.id);
                  setModalOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
