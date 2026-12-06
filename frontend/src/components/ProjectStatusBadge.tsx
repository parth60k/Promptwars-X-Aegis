import { BadgeCheck } from "lucide-react";
import { useLanguage } from "../lib/i18n";
import type { ProjectStatus } from "../types/api";

interface ProjectStatusBadgeProps {
  status: ProjectStatus;
  aiAssisted: boolean;
}

export function ProjectStatusBadge({ status, aiAssisted }: ProjectStatusBadgeProps) {
  const { t } = useLanguage();
  const isConfirmed = status === "CLIENT_CONFIRMED";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isConfirmed ? (
        <span className="inline-flex items-center gap-1.5 rounded-md border border-confirmed-border bg-confirmed-surface px-2.5 py-1 text-xs font-semibold text-confirmed">
          <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t.trustLabels.clientConfirmed}
        </span>
      ) : (
        <span className="inline-flex items-center rounded-md border border-border bg-subtle/80 px-2.5 py-1 text-xs font-medium text-muted">
          {status === "DECLINED"
            ? "Client declined"
            : `${t.trustLabels.workerSubmitted} — awaiting confirmation`}
        </span>
      )}

      {aiAssisted && (
        <span className="inline-flex items-center rounded-md border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
          {t.trustLabels.aiAssisted}
        </span>
      )}
    </div>
  );
}
