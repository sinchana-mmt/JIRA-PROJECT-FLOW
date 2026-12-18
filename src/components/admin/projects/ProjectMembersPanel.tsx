"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus, Trash2, Loader2, Users } from "lucide-react";
import type { ProjectMemberInfo, AssignableEmployeeOption } from "@/lib/projects";
import {
  addProjectMemberAction,
  removeProjectMemberAction,
} from "@/app/actions/projects";
import { UserAvatar } from "@/components/UserAvatar";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";

interface ProjectMembersPanelProps {
  projectId: string;
  members: ProjectMemberInfo[];
  availableEmployees: AssignableEmployeeOption[];
}

/**
 * Interactive project membership manager allowing admins to search, add, or remove employees.
 */
export function ProjectMembersPanel({
  projectId,
  members,
  availableEmployees,
}: ProjectMembersPanelProps) {
  const router = useRouter();
  const memberIds = new Set(members.map((m) => m.id));
  const unassignedEmployees = availableEmployees.filter(
    (e) => !memberIds.has(e.id)
  );

  const [selectedUserId, setSelectedUserId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleAdd = () => {
    const targetId = selectedUserId;
    if (!targetId) {
      setError("Please select an employee to add.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await addProjectMemberAction(projectId, targetId);
      if (!res.success) {
        setError(res.error ?? "Unable to add member.");
        return;
      }
      setSelectedUserId("");
      router.refresh();
    });
  };

  const handleRemove = (userId: string) => {
    setError(null);
    startTransition(async () => {
      const res = await removeProjectMemberAction(projectId, userId);
      if (!res.success) {
        setError(res.error ?? "Unable to remove member.");
        return;
      }
      router.refresh();
    });
  };

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
          <h3 className="text-base font-bold text-foreground">
            Project Members ({members.length})
          </h3>
        </div>
      </div>

      {/* Add member control with searchable employee dropdown */}
      {unassignedEmployees.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <SearchableEmployeeSelect
              options={unassignedEmployees}
              value={selectedUserId}
              onChange={setSelectedUserId}
              placeholder="Search and select employee..."
              allowEmpty={false}
              disabled={isPending}
            />
          </div>
          <button
            type="button"
            disabled={isPending || !selectedUserId}
            onClick={handleAdd}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Add Member
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

      {/* Assigned members list */}
      {members.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
          No employees assigned to this project yet.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar
                  name={member.name}
                  email={member.email}
                  image={member.image}
                  size="sm"
                />
                <div className="min-w-0">
                  <Link
                    href={`/admin/employees/${member.id}`}
                    className="block truncate text-xs font-semibold text-foreground hover:text-accent"
                  >
                    {member.name ?? "Employee"}
                  </Link>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {member.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isPending}
                onClick={() => handleRemove(member.id)}
                title="Remove member from project"
                className="rounded-lg border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive/35 hover:bg-destructive/12 hover:text-destructive disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
