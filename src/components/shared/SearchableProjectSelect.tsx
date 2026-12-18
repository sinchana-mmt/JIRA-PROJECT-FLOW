"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, FolderKanban, Search, X } from "lucide-react";

export interface ProjectSelectOption {
  id: string;
  name: string;
  status?: string;
}

interface SearchableProjectSelectProps {
  id?: string;
  options: ProjectSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Searchable dropdown selector for choosing a Project cleanly.
 */
export function SearchableProjectSelect({
  id,
  options,
  value,
  onChange,
  placeholder = "Search projects...",
  emptyLabel = "All Projects",
  disabled = false,
  className = "",
}: SearchableProjectSelectProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const selected = useMemo(
    () => options.find((o) => o.id === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        (o.status ?? "").toLowerCase().includes(q)
    );
  }, [options, query]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:border-accent/60 focus:border-accent focus:outline-none disabled:opacity-60"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <FolderKanban
            className="h-3.5 w-3.5 shrink-0 text-accent"
            aria-hidden="true"
          />
          <span className="truncate">
            {selected ? selected.name : emptyLabel}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {value && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear selected project"
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setQuery("");
                setOpen(false);
              }}
              className="rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </span>
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full min-w-[220px] rounded-xl border border-border bg-white p-2 shadow-xl">
          <div className="relative mb-1.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-lg border border-border bg-background py-1.5 pr-2.5 pl-8 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
            />
          </div>

          <ul className="max-h-52 overflow-y-auto space-y-0.5 text-xs">
            <li>
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setQuery("");
                  setOpen(false);
                }}
                className={`w-full rounded-lg px-2.5 py-1.5 text-left font-medium transition-colors ${
                  !value
                    ? "bg-secondary font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-background"
                }`}
              >
                {emptyLabel}
              </button>
            </li>
            {filtered.length === 0 ? (
              <li className="px-2.5 py-2 text-center text-[11px] text-muted-foreground">
                No matching projects
              </li>
            ) : (
              filtered.map((opt) => (
                <li key={opt.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      setQuery("");
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                      opt.id === value
                        ? "bg-secondary font-semibold text-foreground"
                        : "text-foreground/85 hover:bg-background"
                    }`}
                  >
                    <span className="truncate">{opt.name}</span>
                    {opt.status && (
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {opt.status.replaceAll("_", " ")}
                      </span>
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
