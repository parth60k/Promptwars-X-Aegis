import {
  ArrowRight,
  BadgeCheck,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "../lib/i18n";
import { buildWhatsAppContactUrl } from "../lib/publicUrl";
import type { WorkerMatchItem } from "../types/api";
import { MatchReasonList } from "./MatchReasonList";

const API_BASE_FOR_ASSETS = (
  (typeof import.meta !== "undefined" && import.meta.env
    ? import.meta.env.VITE_API_BASE_URL
    : undefined) || "http://localhost:8000/api"
).replace(/\/api\/?$/, "");

function resolveAssetUrl(path: string): string {
  return path.startsWith("http") ? path : `${API_BASE_FOR_ASSETS}${path}`;
}

interface WorkerMatchCardProps {
  match: WorkerMatchItem;
}

export function WorkerMatchCard({ match }: WorkerMatchCardProps) {
  const { t } = useLanguage();
  const d = t.discovery;

  const canContact = match.show_phone_publicly && Boolean(match.phone);
  const whatsappUrl =
    canContact && match.phone ? buildWhatsAppContactUrl(match.phone) : null;

  return (
    <article className="editorial-card p-6 transition-all duration-150 hover:border-border-strong sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-muted">
              {match.worker_public_id}
            </span>
            <span aria-hidden="true" className="text-border-strong">
              ·
            </span>
            <span className="font-semibold uppercase tracking-[0.1em] text-accent-dark">
              {match.primary_trade}
            </span>
            {match.is_demo && (
              <>
                <span aria-hidden="true" className="text-border-strong">
                  ·
                </span>
                <span className="rounded-md border border-warning-border bg-warning-surface px-2 py-0.5 text-[11px] font-medium text-warning">
                  Simulated demo
                </span>
              </>
            )}
          </div>

          <h3 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-ink sm:text-[1.7rem]">
            {match.name}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5 text-ink-soft">
              <MapPin className="h-3.5 w-3.5 text-accent-dark" aria-hidden="true" />
              {match.location}
            </span>

            {match.experience_years !== null && (
              <span>{match.experience_years} yrs experience</span>
            )}

            {match.daily_rate_inr !== null && (
              <span>₹{match.daily_rate_inr}/day indicative</span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="text-left sm:text-right">
            <span className="editorial-kicker block">{d.matchScoreLabel}</span>
            <span className="font-serif text-xl font-medium text-ink">
              {match.score}/100
            </span>
          </div>

          {match.confirmed_project_count > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-confirmed-border bg-confirmed-surface px-2.5 py-1 text-xs font-semibold text-confirmed">
              <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {match.confirmed_project_count} {t.trustLabels.clientConfirmed.toLowerCase()}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-lg border border-border bg-subtle/70 px-2.5 py-1 text-xs font-medium text-muted">
              {d.noConfirmedYetLabel}
            </span>
          )}
        </div>
      </div>

      {match.skills.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {match.skills.map((skill) => {
            const isHighlighted = match.matched_skills.includes(skill);
            return (
              <span
                key={skill}
                className={`rounded-md px-2.5 py-1 text-xs ${
                  isHighlighted
                    ? "border border-accent-mid/50 bg-accent-soft font-semibold text-accent-dark"
                    : "border border-border bg-canvas text-ink-soft"
                }`}
              >
                {skill}
              </span>
            );
          })}
        </div>
      )}

      <div className="mt-4">
        <MatchReasonList heading={d.whyMatchedHeading} reasons={match.reasons} />
      </div>

      {match.relevant_projects.length > 0 && (
        <div className="mt-5 space-y-2.5">
          <p className="editorial-kicker">{d.evidenceHeading}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {match.relevant_projects.map((proj) => {
              const isConfirmed = proj.status === "CLIENT_CONFIRMED";
              return (
                <div
                  key={proj.public_project_id}
                  className="flex items-start gap-3.5 rounded-xl border border-border bg-canvas/70 p-3"
                >
                  {proj.image_path && (
                    <img
                      src={resolveAssetUrl(proj.image_path)}
                      alt={proj.title}
                      className="h-16 w-20 shrink-0 rounded-lg border border-border bg-subtle object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs font-semibold leading-snug text-ink">
                      {proj.title}
                    </p>
                    <div className="mt-1.5">
                      {isConfirmed ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-confirmed-border bg-confirmed-surface px-2 py-0.5 text-[11px] font-semibold text-confirmed">
                          <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                          {t.trustLabels.clientConfirmed}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                          {t.trustLabels.workerSubmitted}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Link
          to={`/worker/${match.worker_public_id}/public`}
          className="btn-olive"
        >
          {d.viewHunarCardCta}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>

        {canContact && match.phone && (
          <a href={`tel:${match.phone}`} className="btn-secondary">
            <Phone className="h-4 w-4 text-accent-dark" aria-hidden="true" />
            {t.publicProfile.callCta}
          </a>
        )}

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
          >
            <MessageCircle className="h-4 w-4 text-accent-dark" aria-hidden="true" />
            {t.publicProfile.whatsappCta}
          </a>
        )}
      </div>
    </article>
  );
}
