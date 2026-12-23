"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  GitBranch,
  Loader2,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import type { Role } from "@prisma/client";
import type {
  GlobalSearchItem,
  GlobalSearchResponse,
  SearchResultType,
} from "@/lib/search-types";

interface GlobalSearchProps {
  role: Role;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const trimmed = query.trim();
  if (!trimmed) {
    return <>{text}</>;
  }

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, "gi");
  const parts = text.split(regex);
  const lowerQuery = trimmed.toLowerCase();

  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === lowerQuery ? (
          <mark
            key={`${part}-${index}`}
            className="rounded bg-accent/20 px-0.5 font-semibold text-foreground"
          >
            {part}
          </mark>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
  );
}

function KindIcon({ kind }: { kind: GlobalSearchItem["kind"] }) {
  if (kind === "CUSTOMER") {
    return <Building2 className="h-4 w-4 text-accent" aria-hidden="true" />;
  }
  if (kind === "BRANCH") {
    return <GitBranch className="h-4 w-4 text-accent" aria-hidden="true" />;
  }
  if (kind === "PROJECT") {
    return <FolderKanban className="h-4 w-4 text-accent" aria-hidden="true" />;
  }
  if (kind === "EMPLOYEE") {
    return <UserCheck className="h-4 w-4 text-success" aria-hidden="true" />;
  }
  return <CheckSquare className="h-4 w-4 text-accent" aria-hidden="true" />;
}

export function GlobalSearch({ role }: GlobalSearchProps) {
  const isAdmin = role === "ADMIN";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [type, setType] = useState<SearchResultType>("ALL");
  const [page, setPage] = useState(1);
  const [searchResult, setSearchResult] = useState<{
    key: string;
    response: GlobalSearchResponse | null;
    error: string | null;
  } | null>(null);

  const requestKey = debouncedQuery ? `${debouncedQuery}::${type}::${page}` : "";
  const loading = Boolean(debouncedQuery) && searchResult?.key !== requestKey;
  const data =
    debouncedQuery && searchResult?.key === requestKey
      ? searchResult.response
      : null;
  const error =
    debouncedQuery && searchResult?.key === requestKey
      ? searchResult.error
      : null;

  const filterOptions = useMemo(() => {
    const base: Array<{ value: SearchResultType; label: string; count?: number }> = [
      { value: "ALL", label: "All" },
      { value: "CUSTOMER", label: "Customers", count: data?.counts.customers },
      { value: "BRANCH", label: "Branches", count: data?.counts.branches },
      { value: "PROJECT", label: "Projects", count: data?.counts.projects },
      { value: "TASK", label: "Tasks", count: data?.counts.tasks },
      { value: "ISSUE_KEY", label: "Issue Keys", count: data?.counts.issueKeys },
    ];
    if (isAdmin) {
      base.push({
        value: "EMPLOYEE",
        label: "Employees",
        count: data?.counts.employees,
      });
    }
    return base;
  }, [data, isAdmin]);

  // Debounce query input
  useEffect(() => {
    const trimmed = query.trim();
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [query]);

  // Fetch search results whenever debouncedQuery, type, or page changes
  useEffect(() => {
    if (!debouncedQuery) {
      return;
    }

    const controller = new AbortController();
    const activeKey = `${debouncedQuery}::${type}::${page}`;

    const params = new URLSearchParams({
      q: debouncedQuery,
      type,
      page: String(page),
      pageSize: "6",
    });

    fetch(`/api/search?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error || "Unable to complete search.");
        }
        return (await res.json()) as GlobalSearchResponse;
      })
      .then((json) => {
        setSearchResult({ key: activeKey, response: json, error: null });
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setSearchResult({
          key: activeKey,
          response: null,
          error: err instanceof Error ? err.message : "Search failed.",
        });
      });

    return () => controller.abort();
  }, [debouncedQuery, type, page]);

  // Close on click outside or Escape, plus Ctrl/Cmd+K shortcut
  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        setMobileOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      } else if (event.key === "Escape") {
        setOpen(false);
        setMobileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function clearSearch() {
    setQuery("");
    setDebouncedQuery("");
    setSearchResult(null);
    setPage(1);
  }

  function closePanel() {
    setOpen(false);
    setMobileOpen(false);
  }

  const resultsPanel = (
    <div className="mt-2 overflow-hidden rounded-2xl border border-border bg-white shadow-xl">
      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-background px-3 py-2">
        {filterOptions.map((option) => {
          const active = type === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                setType(option.value);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? "bg-primary text-white shadow-xs"
                  : "bg-white text-muted-foreground ring-1 ring-border hover:bg-secondary"
              }`}
            >
              <span>{option.label}</span>
              {typeof option.count === "number" && debouncedQuery && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active ? "bg-accent text-white" : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {option.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="max-h-88 overflow-y-auto">
        {!debouncedQuery ? (
          <div className="px-4 py-6 text-center text-xs text-muted-foreground">
            Search across {isAdmin ? "projects, tasks, issue keys, and employees" : "your projects, assigned tasks, and issue keys"}.
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
            <span>Searching workspace...</span>
          </div>
        ) : error ? (
          <div className="px-4 py-6 text-center text-xs text-destructive">
            {error}
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm font-medium text-foreground/85">
              No matching results found
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try a different keyword, issue key (e.g. PF-001), or switch filter type.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {data.items.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <Link
                  href={item.href}
                  onClick={closePanel}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-secondary"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-secondary">
                    <KindIcon kind={item.kind} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-foreground">
                        <HighlightMatch text={item.badge} query={debouncedQuery} />
                      </span>
                      <span className="truncate text-sm font-semibold text-foreground">
                        <HighlightMatch text={item.title} query={debouncedQuery} />
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <HighlightMatch text={item.subtitle} query={debouncedQuery} />
                    </p>
                  </div>
                  {item.meta && (
                    <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {item.meta}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Pagination footer */}
      {data && data.total > 0 && (
        <div className="flex items-center justify-between border-t border-border bg-background px-3 py-2 text-xs text-muted-foreground">
          <span>
            {data.total} result{data.total === 1 ? "" : "s"}
          </span>
          {data.totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={data.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:bg-background disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous search page"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="px-1 font-medium text-foreground/85">
                {data.page} / {data.totalPages}
              </span>
              <button
                type="button"
                disabled={data.page >= data.totalPages || loading}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:bg-background disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next search page"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      {/* Mobile search trigger */}
      <button
        type="button"
        onClick={() => {
          setMobileOpen((prev) => !prev);
          setOpen(true);
        }}
        aria-label="Open global search"
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-white text-muted-foreground transition-colors hover:border-accent/60 hover:bg-secondary hover:text-accent md:hidden"
      >
        <Search className="h-4.5 w-4.5" aria-hidden="true" />
      </button>

      {/* Desktop search input */}
      <div className="relative hidden md:block md:w-64 lg:w-80">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          aria-label={
            isAdmin
              ? "Search projects, tasks, issue keys, and employees"
              : "Search your projects, tasks, and issue keys"
          }
          placeholder={
            isAdmin
              ? "Search projects, tasks, PF-001, employees..."
              : "Search projects, tasks, PF-001..."
          }
          className="w-full rounded-xl border border-border bg-background py-2 pr-14 pl-9 text-xs text-foreground transition-colors placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/20 focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={clearSearch}
            aria-label="Clear search"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground/80 hover:text-foreground/85"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-border bg-white px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground/80 lg:inline-block">
            Ctrl K
          </kbd>
        )}

        {open && (
          <div className="absolute top-full right-0 z-50 w-[420px] max-w-[92vw]">
            {resultsPanel}
          </div>
        )}
      </div>

      {/* Mobile expandable search overlay */}
      {mobileOpen && (
        <div className="fixed inset-x-0 top-16 z-50 border-b border-border bg-white p-3 shadow-lg md:hidden">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              aria-label="Global search"
              placeholder={
                isAdmin
                  ? "Search projects, tasks, PF-001, employees..."
                  : "Search projects, tasks, PF-001..."
              }
              className="w-full rounded-xl border border-border bg-background py-2.5 pr-16 pl-9 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={closePanel}
              aria-label="Close search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary"
            >
              Close
            </button>
          </div>
          {resultsPanel}
        </div>
      )}
    </div>
  );
}
