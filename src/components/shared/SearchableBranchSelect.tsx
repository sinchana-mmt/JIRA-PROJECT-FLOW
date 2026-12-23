"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, GitBranch, Search, X } from "lucide-react";
import type { CustomerBranchFlatOption } from "@/lib/customers";

interface SearchableBranchSelectProps {
  branches: CustomerBranchFlatOption[];
  value: string;
  onChange: (value: string) => void;
  name?: string;
  id?: string;
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
}

/**
 * Searchable single-select dropdown for choosing a customer's physical branch
 * by branch code, branch name, or city/state/country.
 */
export function SearchableBranchSelect({
  branches,
  value,
  onChange,
  name = "branchId",
  id = "branch-select",
  placeholder = "Select Branch...",
  emptyLabel = "Company-wide / All Branches",
  disabled = false,
}: SearchableBranchSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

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
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches]
  );

  const selected = useMemo(
    () => branches.find((b) => b.id === value) ?? null,
    [branches, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter((b) => {
      const parentName = b.parentBranchId
        ? branchMap.get(b.parentBranchId)?.name ?? ""
        : "";
      const hay = [
        b.branchCode,
        b.name,
        parentName,
        b.city,
        b.state,
        b.country,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [branches, branchMap, query]);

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
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-left text-sm text-foreground transition-colors hover:border-accent/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/20 disabled:cursor-not-allowed disabled:bg-background/60 disabled:opacity-60"
      >
        <span className="flex min-w-0 items-center gap-2">
          <GitBranch
            className="h-4 w-4 shrink-0 text-muted-foreground/80"
            aria-hidden="true"
          />
          {selected ? (
            <span className="truncate">
              <span className="font-semibold text-foreground">
                {selected.name}
              </span>
              <span className="ml-2 rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                {selected.branchCode}
              </span>
              {selected.city && (
                <span className="ml-1.5 text-xs text-muted-foreground">
                  ({selected.city})
                </span>
              )}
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
                placeholder="Search branch name, ID, or city..."
                className="w-full rounded-lg border border-border bg-background py-1.5 pr-7 pl-8 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear branch search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground/80 hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <ul className="max-h-56 overflow-y-auto p-1 text-xs">
            <li>
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                  value === ""
                    ? "bg-secondary font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-background"
                }`}
              >
                <span>{emptyLabel}</span>
                {value === "" && (
                  <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                )}
              </button>
            </li>

            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-muted-foreground">
                No matching branches found.
              </li>
            ) : (
              filtered.map((b) => {
                const isSelected = b.id === value;
                const parent = b.parentBranchId
                  ? branchMap.get(b.parentBranchId)
                  : null;
                const loc = [b.city, b.state, b.country]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(b.id);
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
                          {parent ? `${parent.name} → ${b.name}` : b.name}
                        </span>
                        <span className="block truncate text-[10px] text-muted-foreground">
                          {b.branchCode}
                          {loc ? ` · ${loc}` : ""}
                          {b.status === "INACTIVE" ? " (Inactive)" : ""}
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
        </div>
      )}
    </div>
  );
}
