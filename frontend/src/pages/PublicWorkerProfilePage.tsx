import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  FolderOpen,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { HunarCard } from "../components/HunarCard";
import { ProjectCard } from "../components/ProjectCard";
import { EditorialBanner, MetaStat } from "../components/ui/Primitives";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import { buildWhatsAppContactUrl } from "../lib/publicUrl";
import type { WorkerPublicResponse } from "../types/api";

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; worker: WorkerPublicResponse }
  | { kind: "error"; message: string; isNotFound: boolean };

export function PublicWorkerProfilePage() {
  const { publicId = "" } = useParams();
  const { t } = useLanguage();
  const pp = t.publicProfile;

  const [state, setState] = useState<LoadState>({ kind: "loading" });

  const loadPublicWorker = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const worker = await apiClient.getPublicWorker(publicId);
      setState({ kind: "ready", worker });
    } catch (err) {
      const isNotFound = err instanceof ApiError && err.status === 404;
      const message =
        err instanceof ApiError
          ? err.detail
          : "Unable to load this public profile. Please check your connection and retry.";
      setState({ kind: "error", message, isNotFound });
    }
  }, [publicId]);

  useEffect(() => {
    void loadPublicWorker();
  }, [loadPublicWorker]);

  if (state.kind === "loading") {
    return (
      <main className="mx-auto max-w-[1140px] px-4 py-10 md:px-8">
        <div className="editorial-card p-6 text-sm text-muted">
          Loading public profile…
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
              <h1 className="font-serif text-xl font-medium">
                {state.isNotFound ? "Worker profile not found" : "Could not load profile"}
              </h1>
              <p className="mt-1 text-sm">{state.message}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            {!state.isNotFound && (
              <button
                type="button"
                onClick={() => void loadPublicWorker()}
                className="btn-secondary"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </button>
            )}
            <Link to="/" className="btn-olive">
              {t.findWorker}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { worker } = state;
  const whatsappUrl =
    worker.show_phone_publicly && worker.phone
      ? buildWhatsAppContactUrl(worker.phone)
      : null;

  const shouldFeatureFirst =
    worker.projects.length >= 3 && worker.projects[0]?.status === "CLIENT_CONFIRMED";

  return (
    <main className="mx-auto max-w-[1140px] space-y-6 px-4 py-8 md:px-8 md:py-10">
      <div className="print-hide">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.findWorker}
        </Link>
      </div>

      {worker.is_demo && (
        <EditorialBanner tone="warning" className="print-hide">
          <p className="font-medium">{t.profile.demoBanner}</p>
        </EditorialBanner>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="print-hide space-y-8">
          <section className="editorial-card p-6 sm:p-8">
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
              <span aria-hidden="true" className="text-border-strong">
                ·
              </span>
              <span className="text-muted">{pp.publicIdentityBadge}</span>
            </div>

            <h1 className="mt-3 font-serif text-4xl font-medium leading-[1.08] tracking-tight text-ink sm:text-[2.75rem]">
              {worker.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-accent-dark" aria-hidden="true" />
                {worker.location}
              </span>
              {worker.experience_years !== null && (
                <span>{worker.experience_years} years experience</span>
              )}
              {worker.daily_rate_inr !== null && (
                <span>₹{worker.daily_rate_inr} / day (indicative)</span>
              )}
            </div>

            {worker.bio && (
              <div className="mt-6 rounded-r-xl border-l-2 border-accent-mid bg-subtle/55 px-4 py-3.5">
                <p className="editorial-kicker">{pp.aboutHeading}</p>
                <p className="mt-1 text-base leading-relaxed text-ink">
                  {worker.bio}
                </p>
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-4 border-y border-border py-5 sm:gap-6">
              <MetaStat
                label={t.profile.confirmedProjects}
                value={worker.confirmed_project_count}
              />
              <MetaStat
                label={pp.submittedCountLabel}
                value={worker.submitted_project_count}
              />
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

            {worker.show_phone_publicly && worker.phone && (
              <div className="mt-7 flex flex-wrap gap-3 border-t border-border pt-6">
                <a href={`tel:${worker.phone}`} className="btn-olive flex-1">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {pp.callCta}
                </a>
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary flex-1"
                  >
                    <MessageCircle
                      className="h-4 w-4 text-accent-dark"
                      aria-hidden="true"
                    />
                    {pp.whatsappCta}
                  </a>
                )}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="font-serif text-2xl font-medium text-ink">
                {pp.portfolioHeading}
              </h2>
              <p className="mt-1 text-sm text-muted">{pp.trustNote}</p>
            </div>

            {worker.projects.length === 0 ? (
              <div className="editorial-card flex flex-col items-center px-6 py-12 text-center">
                <FolderOpen className="h-8 w-8 text-muted" aria-hidden="true" />
                <p className="mt-3 text-sm text-muted">{pp.emptyPortfolio}</p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {worker.projects.map((project, idx) => (
                  <ProjectCard
                    key={project.public_project_id}
                    project={project}
                    featured={shouldFeatureFirst && idx === 0}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside aria-label="Hunar Card" className="lg:sticky lg:top-24">
          <HunarCard worker={worker} showOpenPublicLink={false} />
        </aside>
      </div>
    </main>
  );
}
