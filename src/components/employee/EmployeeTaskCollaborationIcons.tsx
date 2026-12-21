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

interface EmployeeTaskCollaborationIconsProps {
  taskId: string;
  currentUserId: string;
  currentUserRole: Role;
  comments: SerializedCommentNode[];
  attachments: AttachmentItem[];
  storageStatus: StorageStatus;
  initialPanel?: "comments" | "attachments" | null;
}

/**
 * Compact icon triggers for Comments and Attachments on Employee My Tasks cards.
 * Clicking an icon opens the existing CommentsSection or AttachmentsSection interface.
 */
export function EmployeeTaskCollaborationIcons({
  taskId,
  currentUserId,
  currentUserRole,
  comments,
  attachments,
  storageStatus,
  initialPanel = null,
}: EmployeeTaskCollaborationIconsProps) {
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

  const commentsLabel =
    commentsCount > 0 ? `Comments (${commentsCount})` : "Comments";
  const attachmentsLabel =
    attachmentsCount > 0 ? `Attachments (${attachmentsCount})` : "Attachments";

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Collaboration
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePanel("comments")}
            title={commentsLabel}
            aria-label={commentsLabel}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground/85 transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring/25"
          >
            <MessageSquare
              className="h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            {commentsCount > 0 && (
              <span className="rounded-full border border-border/70 bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none text-foreground">
                {commentsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActivePanel("attachments")}
            title={attachmentsLabel}
            aria-label={attachmentsLabel}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground/85 transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring/25"
          >
            <Paperclip
              className="h-4 w-4 shrink-0 text-accent"
              aria-hidden="true"
            />
            {attachmentsCount > 0 && (
              <span className="rounded-full border border-border/70 bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none text-foreground">
                {attachmentsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activePanel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activePanel === "comments" ? "Task Comments" : "Task Attachments"
          }
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={() => setActivePanel(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-transparent shadow-2xl">
            <button
              type="button"
              onClick={() => setActivePanel(null)}
              aria-label="Close panel"
              className="absolute top-3.5 right-3.5 z-20 rounded-xl border border-border bg-white p-1.5 text-muted-foreground shadow-2xs transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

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
      )}
    </>
  );
}
