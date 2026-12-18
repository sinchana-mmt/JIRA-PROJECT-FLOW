import type { ProjectStatus } from "@prisma/client";
import { PROJECT_STATUS_META } from "@/lib/project-progress";

interface ProjectStatusBadgeProps {
  status: ProjectStatus;
}

/**
 * Consistent status pill for ProjectStatus values.
 */
export function ProjectStatusBadge({ status }: ProjectStatusBadgeProps) {
  const meta = PROJECT_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}
