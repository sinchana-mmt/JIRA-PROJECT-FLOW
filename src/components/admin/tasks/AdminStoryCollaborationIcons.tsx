"use client";

import { useEffect, useState } from "react";
import type { Role } from "@prisma/client";
import { MessageSquare, Paperclip, X } from "lucide-react";
import type {
  AttachmentItem,
  SerializedCommentNode,
} from "@/lib/collaboration";
import type { StorageStatus } from "@/lib/storage";
import { CommentsSection } from "@/components/collaboration/CommentsSection";
import { AttachmentsSection } from "@/components/collaboration/AttachmentsSection";

interface AdminStoryCollaborationIconsProps {
  taskId: string;
  currentUserId: string;
  currentUserRole: Role;
  comments: SerializedCommentNode[];
  attachments: AttachmentItem[];
  storageStatus: StorageStatus;
  initialPanel?: "comments" | "attachments" | null;
}

/**
 * Compact icon triggers for Comments and Attachments on Admin Story Detail pages.
 * Clicking either icon opens a wide, scrollable modal rendering the existing
 * CommentsSection or AttachmentsSection interface with full functionality preserved.
 */
export function AdminStoryCollaborationIcons({
  taskId,
  currentUserId,
  currentUserRole,
  comments,
  attachments,
  storageStatus,
  initialPanel = null,
}: AdminStoryCollaborationIconsProps) {
  const [activePanel, setActivePanel] = useState<
    "comments" | "attachments" | null
  >(initialPanel);

  useEffect(() => {
    if (!activePanel) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActivePanel(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activePanel]);

  const commentsCount =
    comments.length +
    comments.reduce((acc, item) => acc + item.replies.length, 0);
  const attachmentsCount = attachments.length;

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Collaboration
        </span>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActivePanel("comments")}
            title="Comments"
            aria-label={`Comments (${commentsCount})`}
            className="inline-flex h-9 min-w-[3.75rem] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground/85 transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring/25"
          >
            <MessageSquare
              className="h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <span className="rounded-full border border-border/70 bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none text-foreground">
              {commentsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActivePanel("attachments")}
            title="Attachments"
            aria-label={`Attachments (${attachmentsCount})`}
            className="inline-flex h-9 min-w-[3.75rem] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground/85 transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring/25"
          >
            <Paperclip
              className="h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            <span className="rounded-full border border-border/70 bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none text-foreground">
              {attachmentsCount}
            </span>
          </button>
        </div>
      </div>

      {activePanel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activePanel === "comments" ? "Story Comments" : "Story Attachments"
          }
          className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={() => setActivePanel(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-4xl rounded-2xl shadow-2xl">
            <button
              type="button"
              onClick={() => setActivePanel(null)}
              aria-label="Close panel"
              className="absolute top-4 right-4 z-20 rounded-xl border border-border bg-white p-1.5 text-muted-foreground shadow-2xs transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="max-h-[88vh] overflow-y-auto rounded-2xl">
              {activePanel === "comments" ? (
                <CommentsSection
                  targetType="task"
                  targetId={taskId}
                  currentUserId={currentUserId}
                  currentUserRole={currentUserRole}
                  comments={comments}
                />
              ) : (
                <AttachmentsSection
                  targetType="task"
                  targetId={taskId}
                  currentUserId={currentUserId}
                  currentUserRole={currentUserRole}
                  attachments={attachments}
                  storageStatus={storageStatus}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
