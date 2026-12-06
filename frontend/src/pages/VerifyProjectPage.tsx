import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldAlert,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import type {
  VerificationContextResponse,
  VerificationDecisionResponse,
} from "../types/api";

const API_ORIGIN = (
  (typeof import.meta !== "undefined" && import.meta.env
    ? import.meta.env.VITE_API_BASE_URL
    : undefined) || "http://localhost:8000/api"
).replace(/\/api\/?$/, "");

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; context: VerificationContextResponse }
  | { kind: "error"; message: string; isNotFound: boolean };

export function VerifyProjectPage() {
  const { token = "" } = useParams();
  const { t } = useLanguage();
  const cv = t.clientVerify;

  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [clientName, setClientName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [decisionResult, setDecisionResult] =
    useState<VerificationDecisionResponse | null>(null);

  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "referrer";
    meta.content = "no-referrer";
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const loadContext = useCallback(async () => {
    setState({ kind: "loading" });
    setSubmitError(null);
    try {
      const context = await apiClient.getVerificationContext(token);
      setState({ kind: "ready", context });
    } catch (err) {
      const isNotFound = err instanceof ApiError && err.status === 404;
      const message =
        err instanceof ApiError
          ? err.detail
          : "Unable to load verification details. Check your internet connection and try again.";
      setState({ kind: "error", message, isNotFound });
    }
  }, [token]);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  const handleDecision = async (decision: "confirm" | "decline") => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await apiClient.submitVerificationDecision(token, {
        decision,
        client_name: clientName.trim() ? clientName.trim() : null,
      });
      setDecisionResult(result);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Could not submit your response right now. Please try again.";
      setSubmitError(message);
      await loadContext();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (state.kind === "loading") {
    return (
      <main className="mx-auto max-w-[660px] px-4 py-10 md:px-6">
        <div className="editorial-card flex items-center gap-3 p-6 text-sm text-muted">
          <Loader2 className="h-5 w-5 animate-spin text-accent-dark" aria-hidden="true" />
          <span>Loading work confirmation details…</span>
        </div>
      </main>
    );
  }

  if (state.kind === "error") {
    return (
      <main className="mx-auto max-w-[660px] px-4 py-10 md:px-6">
        <div
          role="alert"
          className="rounded-2xl border border-danger-border bg-danger-surface p-6 text-danger"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-serif text-xl font-medium">
                {state.isNotFound ? cv.invalidTitle : "Unable to load link"}
              </h1>
              <p className="mt-1.5 text-sm">{state.message}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            {!state.isNotFound && (
              <button
                type="button"
                onClick={() => void loadContext()}
                className="btn-secondary"
              >
                Retry
              </button>
            )}
            <Link to="/" className="btn-olive">
              Go to USTAAD
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { context } = state;
  const firstImage = context.image_paths[0]
    ? context.image_paths[0].startsWith("http")
      ? context.image_paths[0]
      : `${API_ORIGIN}${context.image_paths[0]}`
    : null;

  return (
    <main className="mx-auto max-w-[660px] px-4 py-8 md:px-6 md:py-10">
      <article className="editorial-card overflow-hidden">
        <div className="border-b border-border bg-subtle/55 px-6 py-5">
          <p className="editorial-kicker text-accent-dark">USTAAD · Project Confirmation</p>
          <h1 className="mt-1.5 font-serif text-3xl font-medium tracking-tight text-ink">
            {cv.heading}
          </h1>
          <p className="mt-1.5 text-sm text-ink-soft">
            {cv.workerLabel}:{" "}
            <span className="font-semibold text-ink">{context.worker_name}</span>{" "}
            <span className="font-mono text-xs text-muted">
              ({context.worker_public_id})
            </span>
          </p>
        </div>

        {context.is_demo && (
          <div className="flex items-start gap-2.5 border-b border-warning-border bg-warning-surface px-6 py-3 text-xs text-warning">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="font-medium">
              Simulated demo record — this project belongs to a prototype demo fixture.
            </p>
          </div>
        )}

        {firstImage && (
          <div className="border-b border-border bg-subtle">
            <img
              src={firstImage}
              alt={context.title}
              className="max-h-80 w-full object-cover"
            />
          </div>
        )}

        <div className="space-y-5 p-6 sm:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="font-mono font-semibold text-ink-soft">
                {context.public_project_id}
              </span>
              <span aria-hidden="true" className="text-border-strong">
                ·
              </span>
              <span className="font-semibold capitalize text-accent-dark">
                {context.trade_tag}
              </span>
            </div>
            <h2 className="mt-2 font-serif text-2xl font-medium text-ink">
              {context.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              {context.description}
            </p>
            {context.worker_context &&
              context.worker_context.trim() !== context.description.trim() && (
                <div className="mt-3.5 rounded-r-lg border-l-2 border-sage bg-subtle/60 px-3.5 py-2.5 text-sm text-ink-soft">
                  <span className="font-semibold text-ink">{cv.contextLabel}: </span>
                  {context.worker_context}
                </div>
              )}
          </div>

          {decisionResult ? (
            decisionResult.decision_recorded === "CLIENT_CONFIRMED" ? (
              <div
                role="status"
                className="rounded-xl border border-confirmed-border bg-confirmed-surface p-5 text-confirmed"
              >
                <div className="flex items-start gap-3">
                  <BadgeCheck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="font-serif text-lg font-medium">{cv.confirmedTitle}</h3>
                    <p className="mt-1 text-sm">{cv.confirmedBody}</p>
                    {decisionResult.confirmed_at && (
                      <p className="mt-2 text-xs font-medium">
                        Recorded on{" "}
                        {new Date(decisionResult.confirmed_at).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                role="status"
                className="rounded-xl border border-border bg-subtle/60 p-5 text-ink"
              >
                <div className="flex items-start gap-3">
                  <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-muted" aria-hidden="true" />
                  <div>
                    <h3 className="font-serif text-lg font-medium">{cv.declinedTitle}</h3>
                    <p className="mt-1 text-sm text-muted">{cv.declinedBody}</p>
                  </div>
                </div>
              </div>
            )
          ) : !context.can_confirm ? (
            context.state_reason === "already_confirmed" ? (
              <div className="rounded-xl border border-confirmed-border bg-confirmed-surface p-5 text-confirmed">
                <div className="flex items-start gap-3">
                  <BadgeCheck className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="font-serif text-lg font-medium">
                      {cv.alreadyConfirmedTitle}
                    </h3>
                    <p className="mt-1 text-sm">{cv.alreadyConfirmedBody}</p>
                    {context.confirmed_at && (
                      <p className="mt-1.5 text-xs font-medium">
                        Confirmed on {new Date(context.confirmed_at).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : context.state_reason === "expired" ? (
              <div className="rounded-xl border border-warning-border bg-warning-surface p-5 text-warning">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="font-serif text-lg font-medium">{cv.expiredTitle}</h3>
                    <p className="mt-1 text-sm">{cv.expiredBody}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-subtle/60 p-5 text-ink">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-warning" aria-hidden="true" />
                  <div>
                    <h3 className="font-serif text-lg font-medium">{cv.alreadyUsedTitle}</h3>
                    <p className="mt-1 text-sm text-muted">{cv.alreadyUsedBody}</p>
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl border border-warning-border bg-warning-surface p-4 text-sm text-ink">
                <p className="font-medium leading-relaxed">
                  You are confirming that this work was completed. This does not
                  independently certify workmanship quality or the legal identity of
                  the worker.
                </p>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-surface p-3.5 text-sm text-danger"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="client-name-input"
                  className="block text-sm font-semibold text-ink"
                >
                  {cv.clientNameLabel}
                </label>
                <input
                  id="client-name-input"
                  type="text"
                  maxLength={120}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  disabled={isSubmitting}
                  placeholder={cv.clientNamePlaceholder}
                  className="editorial-input mt-1.5"
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void handleDecision("confirm")}
                  disabled={isSubmitting}
                  className="btn-olive flex-1"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  {cv.confirmCta}
                </button>

                <button
                  type="button"
                  onClick={() => void handleDecision("decline")}
                  disabled={isSubmitting}
                  className="btn-secondary"
                >
                  {cv.declineCta}
                </button>
              </div>

              <p className="flex items-center gap-1.5 text-xs text-muted">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Single-use link · Expires{" "}
                {new Date(context.expires_at).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      </article>
    </main>
  );
}
