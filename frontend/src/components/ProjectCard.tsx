import { Calendar } from "lucide-react";
import type { OwnerVerificationSummary, ProjectPublicResponse } from "../types/api";
import { ProjectStatusBadge } from "./ProjectStatusBadge";
import { VerificationRequestPanel } from "./VerificationRequestPanel";

const API_ORIGIN = (
  (typeof import.meta !== "undefined" && import.meta.env
    ? import.meta.env.VITE_API_BASE_URL
    : undefined) || "http://localhost:8000/api"
).replace(/\/api\/?$/, "");

function resolveImageUrl(path: string): string {
  return path.startsWith("http") ? path : `${API_ORIGIN}${path}`;
}

interface ProjectCardProps {
  project: ProjectPublicResponse & { worker_context?: string | null };
  workerPublicId?: string;
  canManageVerification?: boolean;
  verificationSummary?: OwnerVerificationSummary | null;
  onVerificationLinkGenerated?: () => void;
  featured?: boolean;
}

export function ProjectCard({
  project,
  workerPublicId,
  canManageVerification = false,
  verificationSummary = null,
  onVerificationLinkGenerated,
  featured = false,
}: ProjectCardProps) {
  const isConfirmed = project.status === "CLIENT_CONFIRMED";
  const mainImage = project.image_paths[0] ? resolveImageUrl(project.image_paths[0]) : null;
  const extraImages = project.image_paths.slice(1).map(resolveImageUrl);

  return (
    <article
      className={`editorial-card flex flex-col overflow-hidden transition-all duration-150 hover:border-border-strong ${
        featured ? "md:col-span-2" : ""
      }`}
    >
      {mainImage && (
        <div className="border-b border-border bg-subtle">
          <img
            src={mainImage}
            alt={project.title}
            className={`w-full object-cover ${
              featured ? "h-64 sm:h-80" : "h-56"
            }`}
            loading="lazy"
          />
          {extraImages.length > 0 && (
            <div className="flex gap-2 overflow-x-auto border-t border-border bg-surface/90 p-2.5">
              {extraImages.map((imgUrl, idx) => (
                <img
                  key={imgUrl}
                  src={imgUrl}
                  alt={`${project.title} photo ${idx + 2}`}
                  className="h-14 w-20 shrink-0 rounded-lg border border-border object-cover"
                  loading="lazy"
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <ProjectStatusBadge status={project.status} aiAssisted={project.ai_assisted} />

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="font-mono font-semibold text-ink-soft">
            {project.public_project_id}
          </span>
          <span aria-hidden="true" className="text-border-strong">
            ·
          </span>
          <span className="font-medium capitalize text-accent-dark">
            {project.trade_tag}
          </span>
        </div>

        <h3 className="mt-2 font-serif text-xl font-medium leading-snug text-ink sm:text-[1.35rem]">
          {project.title}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{project.description}</p>

        {project.worker_context &&
          project.worker_context.trim() !== project.description.trim() && (
            <div className="mt-3.5 rounded-lg border-l-2 border-sage bg-subtle/55 px-3.5 py-2 text-xs leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">Worker note: </span>
              {project.worker_context}
            </div>
          )}

        {project.skills.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {project.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-border bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-soft"
              >
                {skill}
              </span>
            ))}
          </div>
        )}

        {(project.before_image_path || project.after_image_path) && (
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {project.before_image_path && (
              <div className="overflow-hidden rounded-lg border border-border bg-canvas">
                <div className="border-b border-border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Before
                </div>
                <img
                  src={resolveImageUrl(project.before_image_path)}
                  alt={`${project.title} before`}
                  className="h-28 w-full object-cover"
                  loading="lazy"
                />
              </div>
            )}
            {project.after_image_path && (
              <div className="overflow-hidden rounded-lg border border-border bg-canvas">
                <div className="border-b border-border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  After
                </div>
                <img
                  src={resolveImageUrl(project.after_image_path)}
                  alt={`${project.title} after`}
                  className="h-28 w-full object-cover"
                  loading="lazy"
                />
              </div>
            )}
          </div>
        )}

        <div className="mt-auto pt-4 text-xs text-muted">
          {canManageVerification &&
            workerPublicId &&
            project.status === "SUBMITTED" && (
              <VerificationRequestPanel
                workerPublicId={workerPublicId}
                projectPublicId={project.public_project_id}
                projectTitle={project.title}
                summary={verificationSummary}
                onLinkGenerated={() => onVerificationLinkGenerated?.()}
              />
            )}

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Submitted {new Date(project.submitted_at).toLocaleDateString()}
            </span>
            {isConfirmed && project.confirmed_at && (
              <span className="font-semibold text-confirmed">
                Confirmed {new Date(project.confirmed_at).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
