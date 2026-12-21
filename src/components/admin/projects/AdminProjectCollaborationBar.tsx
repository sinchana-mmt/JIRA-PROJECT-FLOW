"use client";

import { useEffect, useState } from "react";
import { Activity, MessageSquare, X } from "lucide-react";
import type { Role } from "@prisma/client";
import type { EmployeeSelectOption } from "@/components/shared/SearchableEmployeeSelect";
import type { SerializedCommentNode } from "@/lib/collaboration";
import { ProjectCommentsSection } from "@/components/collaboration/ProjectCommentsSection";

export interface ProjectActivityRecord {
  id: string;
  category: string;
  action: string;
  actorName: string;
  createdAt: string;
}

interface AdminProjectCollaborationBarProps {
  projectId: string;
  currentUserRole: Role;
  projectMembers: EmployeeSelectOption[];
  comments: SerializedCommentNode[];
  activities: ProjectActivityRecord[];
}

function countComments(nodes: SerializedCommentNode[]): number {
  return nodes.reduce(
    (sum, node) => sum + 1 + countComments(node.replies),
    0
  );
}

function formatDateTime(dateIso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(dateIso));
}

export function AdminProjectCollaborationBar({
  projectId,
  currentUserRole,
  projectMembers,
  comments,
  activities,
}: AdminProjectCollaborationBarProps) {
  const [activeModal, setActiveModal] = useState<"activity" | "comments" | null>(
    null
  );

  const commentCount = countComments(comments);

  useEffect(() => {
    if (!activeModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeModal]);

  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white px-5 py-3.5 shadow-xs">
        <div className="text-xs text-muted-foreground">
          Review the project timeline or collaborate with project members via
          comments and targeted notifications.
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActiveModal("activity")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent/60 hover:bg-secondary"
          >
            <Activity className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>View Activity</span>
            <span className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground">
              {activities.length}
            </span>
          </button>

          <button
            type="button"
            title="Project Comments"
            aria-label={`Project Comments (${commentCount})`}
            onClick={() => setActiveModal("comments")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent/60 hover:bg-secondary"
          >
            <MessageSquare
              className="h-3.5 w-3.5 text-accent"
              aria-hidden="true"
            />
            <span className="font-mono text-xs font-semibold text-foreground">
              {commentCount}
            </span>
          </button>
        </div>
      </section>

      {activeModal === "activity" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-activity-modal-title"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-background px-5 py-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
                <h2
                  id="project-activity-modal-title"
                  className="text-base font-bold text-foreground"
                >
                  Project Activity ({activities.length})
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close activity modal"
                onClick={() => setActiveModal(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              {activities.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-background p-8 text-center text-xs text-muted-foreground">
                  No activity recorded for this project yet.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {activities.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <p className="text-xs leading-relaxed text-foreground/90">
                        <span className="font-semibold text-foreground">
                          {item.actorName}
                        </span>{" "}
                        {item.action}
                      </p>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {activeModal === "comments" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-comments-modal-title"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-white px-5 py-4">
              <div className="flex items-center gap-2">
                <MessageSquare
                  className="h-4.5 w-4.5 text-accent"
                  aria-hidden="true"
                />
                <h2
                  id="project-comments-modal-title"
                  className="text-base font-bold text-foreground"
                >
                  Project Comments ({commentCount})
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close comments modal"
                onClick={() => setActiveModal(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              <ProjectCommentsSection
                projectId={projectId}
                currentUserRole={currentUserRole}
                projectMembers={projectMembers}
                comments={comments}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
