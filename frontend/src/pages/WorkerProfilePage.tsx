import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  FolderPlus,
  Lock,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { HunarCard } from "../components/HunarCard";
import { ProjectCard } from "../components/ProjectCard";
import { ProjectUploadForm } from "../components/ProjectUploadForm";
import { EditorialBanner, MetaStat } from "../components/ui/Primitives";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import type { ProjectOwnerResponse, WorkerOwnerResponse } from "../types/api";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; worker: WorkerOwnerResponse }
  | { kind: "error"; message: string };

export function WorkerProfilePage() {
  const { publicId = "" } = useParams();
  const location = useLocation();
  const { t } = useLanguage();
  const justCreated = Boolean(
    (location.state as { justCreated?: boolean } | null)?.justCreated
  );
  const justUpdated = Boolean(
    (location.state as { justUpdated?: boolean } | null)?.justUpdated
  );

  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [showAddProject, setShowAddProject] = useState(false);
  const [savedProjectBanner, setSavedProjectBanner] = useState<string | null>(null);

  const loadWorker = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const worker = await apiClient.getWorker(publicId);
      setState({ kind: "ready", worker });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Unable to load worker profile. Check that the backend server is running.";
      setState({ kind: "error", message });
    }
  }, [publicId]);

  useEffect(() => {
    void loadWorker();
  }, [loadWorker]);

  const handleProjectSaved = async (saved: ProjectOwnerResponse) => {
    setShowAddProject(false);
    setSavedProjectBanner(
      `Project "${saved.title}" saved as Worker submitted (${saved.public_project_id}).`
    );
    await loadWorker();
  };

  if (state.kind === "loading") {
    return (
      <main className="mx-auto max-w-[1140px] px-4 py-10 md:px-8">
        <div className="editorial-card p-6 text-sm text-muted">
          Loading worker workspace…
        </div>
      </main>
    );
  }

  if (state.kind === "error") {
    return (
      <main className="mx-auto max-w-[760px] px-4 py-10 md:px-8">
        <div
          role="alert"
          className="rounded-2xl border border-danger-border bg-danger-surface p-6 text-danger"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-serif text-xl font-medium">Could not load profile</h1>
              <p className="mt-1 text-sm">{state.message}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadWorker()}
              className="btn-secondary"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
            <Link to="/" className="btn-olive">
              {t.findWorker}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { worker } = state;

  return (
    <main className="mx-auto max-w-[1140px] space-y-8 px-4 py-8 md:px-8 md:py-10">
      {(justCreated || justUpdated || savedProjectBanner) && (
        <EditorialBanner tone="confirmed" role="status" className="print-hide">
          <p className="font-medium">
            {savedProjectBanner ??
              (justCreated
                ? `Profile created and saved (${worker.public_id}).`
                : "Profile changes saved.")}
          </p>
        </EditorialBanner>
      )}

      {worker.is_demo && (
        <EditorialBanner tone="warning" className="print-hide">
          <p className="font-medium">{t.profile.demoBanner}</p>
        </EditorialBanner>
      )}

      {!worker.is_demo && !worker.has_owner_access && (
        <EditorialBanner tone="info" className="print-hide">
          <p>{t.verification.readOnlyNote}</p>
        </EditorialBanner>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="print-hide space-y-8">
          <section className="editorial-card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-muted">
                    {worker.public_id}
                  </span>
                  <span aria-hidden="true" className="text-border-strong">
                    ·
                  </span>
                  <span className="font-semibold uppercase tracking-[0.12em] text-accent-dark">
                    {worker.primary_trade}
                  </span>
                  {worker.has_owner_access && (
                    <>
                      <span aria-hidden="true" className="text-border-strong">
                        ·
                      </span>
                      <span className="rounded-md bg-accent-soft px-2 py-0.5 font-semibold text-accent-dark">
                        Your workspace
                      </span>
                    </>
                  )}
                </div>

                <h1 className="mt-3 font-serif text-4xl font-medium leading-[1.08] tracking-tight text-ink">
                  {worker.name}
                </h1>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-accent-dark" aria-hidden="true" />
                    {worker.location}
                  </span>
                  <span>
                    {worker.experience_years !== null
                      ? `${worker.experience_years} years experience`
                      : `Experience: ${t.profile.notSpecified}`}
                  </span>
                  <span>
                    {worker.daily_rate_inr !== null
                      ? `₹${worker.daily_rate_inr} / day (indicative)`
                      : `Daily rate: ${t.profile.notSpecified}`}
                  </span>
                </div>
              </div>

              {worker.has_owner_access && (
                <Link
                  to={`/worker/${worker.public_id}/edit`}
                  className="btn-secondary"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  {t.profile.editProfile}
                </Link>
              )}
            </div>

            {worker.bio && (
              <p className="mt-6 rounded-r-xl border-l-2 border-accent-mid bg-subtle/55 px-4 py-3.5 text-base leading-relaxed text-ink">
                {worker.bio}
              </p>
            )}

            <div className="mt-6 grid gap-5 border-y border-border py-5 sm:grid-cols-3">
              <MetaStat
                label={t.profile.confirmedProjects}
                value={worker.confirmed_project_count}
              />
              <MetaStat
                label={t.profile.submittedProjects}
                value={worker.projects.length}
              />
              <div className="border-border py-2 sm:py-0">
                <div className="flex items-center gap-1.5 editorial-kicker">
                  {worker.show_phone_publicly ? (
                    <Phone className="h-3.5 w-3.5 text-accent-dark" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  )}
                  {worker.show_phone_publicly
                    ? t.profile.publicPhoneNote
                    : t.profile.privatePhoneNote}
                </div>
                <div className="mt-1.5 text-base font-semibold text-ink">
                  {worker.phone ?? t.profile.notSpecified}
                </div>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="editorial-kicker">{t.form.skillsLabel}</h2>
              {worker.skills.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {worker.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md border border-border bg-canvas px-3 py-1 text-sm font-medium text-ink-soft"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1.5 text-sm text-muted">{t.profile.notSpecified}</p>
              )}
            </div>
          </section>

          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <h2 className="font-serif text-2xl font-medium text-ink">
                {t.profile.portfolioTitle}
              </h2>

              {worker.has_owner_access && !showAddProject && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedProjectBanner(null);
                    setShowAddProject(true);
                  }}
                  className="btn-olive"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t.profile.addProjectCta}
                </button>
              )}
            </div>

            {worker.has_owner_access && showAddProject && (
              <ProjectUploadForm
                workerPublicId={worker.public_id}
                defaultTrade={worker.primary_trade}
                onSaved={(saved) => void handleProjectSaved(saved)}
                onCancel={() => setShowAddProject(false)}
              />
            )}

            {worker.projects.length === 0 ? (
              <div className="editorial-card flex flex-col items-center px-6 py-12 text-center">
                <FolderPlus className="h-8 w-8 text-muted" aria-hidden="true" />
                <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
                  {t.profile.noProjectsYet}
                </p>
                {worker.has_owner_access && !showAddProject && (
                  <button
                    type="button"
                    onClick={() => setShowAddProject(true)}
                    className="btn-olive mt-5"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {t.profile.addProjectCta}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {worker.projects.map((project) => (
                  <ProjectCard
                    key={project.public_project_id}
                    project={project}
                    workerPublicId={worker.public_id}
                    canManageVerification={worker.has_owner_access}
                    verificationSummary={project.verification_summary}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="print-hide px-1">
            <h2 className="font-serif text-xl font-medium text-ink">
              {t.hunarCard.sectionHeading}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {t.hunarCard.sectionSubtitle}
            </p>
          </div>
          <HunarCard worker={worker} showOpenPublicLink={true} />
        </aside>
      </div>
    </main>
  );
}
