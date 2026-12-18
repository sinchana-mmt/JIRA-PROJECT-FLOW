"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export interface EmployeeSelectOption {
  id: string;
  name: string | null;
  email: string;
  employeeId?: string | null;
  department?: string | null;
}

interface SearchableEmployeeSelectProps {
  options: EmployeeSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  allowEmpty?: boolean;
  name?: string;
  id?: string;
  disabled?: boolean;
}

function getOptionLabel(option: EmployeeSelectOption): string {
  return option.name?.trim() || option.email;
}

function matchesSearch(option: EmployeeSelectOption, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    (option.name ?? "").toLowerCase().includes(q) ||
    option.email.toLowerCase().includes(q) ||
    (option.employeeId ?? "").toLowerCase().includes(q) ||
    (option.department ?? "").toLowerCase().includes(q)
  );
}

/**
 * Searchable single-select dropdown for picking an employee across projects,
 * tasks, and issues.
 */
export function SearchableEmployeeSelect({
  options,
  value,
  onChange,
  placeholder = "Select an employee...",
  emptyLabel = "Unassigned",
  allowEmpty = true,
  name,
  id,
  disabled = false,
}: SearchableEmployeeSelectProps) {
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

  const selected = useMemo(
    () => options.find((opt) => opt.id === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(
    () => options.filter((opt) => matchesSearch(opt, query)),
    [options, query],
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
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-2 text-left text-xs text-foreground transition-colors hover:border-accent/60 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="truncate">
          {selected ? (
            <>
              <span className="font-semibold">{getOptionLabel(selected)}</span>
              {selected.employeeId && (
                <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">
                  ({selected.employeeId})
                </span>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-border bg-white shadow-lg">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, email, or ID..."
                className="w-full rounded-lg border border-border bg-background py-1.5 pr-2.5 pl-8 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <ul role="listbox" className="max-h-56 overflow-y-auto p-1">
            {allowEmpty && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-secondary ${
                    value === ""
                      ? "bg-secondary font-semibold text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  <span>{emptyLabel}</span>
                  {value === "" && (
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  )}
                </button>
              </li>
            )}

            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                No matching employees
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
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-secondary ${
                        isSelected
                          ? "bg-secondary font-semibold text-foreground"
                          : "text-foreground/85"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {getOptionLabel(opt)}
                          {opt.employeeId ? ` (${opt.employeeId})` : ""}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {opt.email}
                          {opt.department ? ` • ${opt.department}` : ""}
                        </p>
                      </div>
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

interface SearchableMultiEmployeeSelectProps {
  options: EmployeeSelectOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  placeholder?: string;
  label?: string;
}

/**
 * Searchable multi-select dropdown for notifying or selecting multiple employees.
 */
export function SearchableMultiEmployeeSelect({
  options,
  selectedIds,
  onChange,
  placeholder = "Search and select employees...",
  label,
}: SearchableMultiEmployeeSelectProps) {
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

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedOptions = useMemo(
    () => options.filter((o) => selectedSet.has(o.id)),
    [options, selectedSet],
  );
  const filtered = useMemo(
    () => options.filter((opt) => matchesSearch(opt, query)),
    [options, query],
  );

  const toggle = (id: string) => {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div ref={containerRef} className="relative space-y-2">
      {label && (
        <span className="block text-xs font-semibold text-foreground/85">
          {label}
        </span>
      )}

      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-2 text-left text-xs text-foreground transition-colors hover:border-accent/60 focus:border-accent focus:outline-none"
      >
        <span className="truncate">
          {selectedOptions.length > 0 ? (
            <span className="font-semibold">
              {selectedOptions.length} employee
              {selectedOptions.length === 1 ? "" : "s"} selected to notify
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </button>

      {selectedOptions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedOptions.map((emp) => (
            <span
              key={emp.id}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-foreground"
            >
              {getOptionLabel(emp)}
              <button
                type="button"
                aria-label={`Remove ${getOptionLabel(emp)}`}
                onClick={() => toggle(emp.id)}
                className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <div className="absolute right-0 left-0 z-40 mt-1 overflow-hidden rounded-xl border border-border bg-white shadow-lg">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search employees..."
                className="w-full rounded-lg border border-border bg-background py-1.5 pr-2.5 pl-8 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
            {options.length > 0 && (
              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => onChange(options.map((o) => o.id))}
                  className="font-semibold text-accent hover:underline"
                >
                  Select all ({options.length})
                </button>
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="font-semibold text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <ul role="listbox" className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                No matching employees
              </li>
            ) : (
              filtered.map((opt) => {
                const checked = selectedSet.has(opt.id);
                return (
                  <li key={opt.id}>
                    <button
                      type="button"
                      onClick={() => toggle(opt.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-secondary ${
                        checked ? "bg-secondary/75 font-semibold" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-foreground">
                          {getOptionLabel(opt)}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {opt.email}
                        </p>
                      </div>
                      {checked && (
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
