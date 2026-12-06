import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  WorkerProfileForm,
  type WorkerFormValues,
} from "../components/WorkerProfileForm";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import { clearWorkerOwnerToken } from "../lib/workerSession";
import type { WorkerCreateRequest, WorkerOwnerResponse } from "../types/api";

function workerToFormValues(worker: WorkerOwnerResponse): WorkerFormValues {
  return {
    name: worker.name,
    primary_trade: worker.primary_trade,
    skills: worker.skills,
    experience_years:
      worker.experience_years !== null ? String(worker.experience_years) : "",
    location: worker.location,
    daily_rate_inr:
      worker.daily_rate_inr !== null ? String(worker.daily_rate_inr) : "",
    phone: worker.phone ?? "",
    show_phone_publicly: worker.show_phone_publicly,
    bio: worker.bio ?? "",
    preferred_language: worker.preferred_language,
  };
}

export function WorkerEditPage() {
  const { publicId = "" } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [worker, setWorker] = useState<WorkerOwnerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadWorker = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiClient.getWorker(publicId);
      setWorker(data);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Unable to load worker profile for editing.";
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [publicId]);

  useEffect(() => {
    void loadWorker();
  }, [loadWorker]);

  const handleUpdate = async (payload: WorkerCreateRequest) => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const updated = await apiClient.updateWorker(publicId, payload);
      navigate(`/worker/${updated.public_id}`, {
        state: { justUpdated: true },
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearWorkerOwnerToken(publicId);
      }
      const message =
        err instanceof ApiError
          ? err.detail
          : "Failed to save updates. Your changes have been preserved.";
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-[780px] px-4 py-8 md:px-6 md:py-10">
      <div className="editorial-card p-6 sm:p-8">
        {loading && <p className="text-sm text-muted">Loading profile…</p>}

        {!loading && loadError && (
          <div
            role="alert"
            className="rounded-xl border border-danger-border bg-danger-surface p-5 text-danger"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="font-medium">{loadError}</p>
            </div>
            <Link to="/" className="btn-olive mt-4">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t.findWorker}
            </Link>
          </div>
        )}

        {!loading && worker && !worker.has_owner_access && (
          <div className="space-y-4">
            <h1 className="font-serif text-2xl font-medium text-ink">
              Read-only profile ({worker.public_id})
            </h1>
            <p className="text-sm text-muted">
              {worker.is_demo
                ? t.profile.demoBanner
                : "Editing is restricted to the browser session that created this worker profile."}
            </p>
            <Link to={`/worker/${worker.public_id}`} className="btn-olive">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to profile
            </Link>
          </div>
        )}

        {!loading && worker && worker.has_owner_access && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <span className="font-mono text-xs font-semibold text-muted">
                  {worker.public_id}
                </span>
                <h1 className="mt-1 font-serif text-3xl font-medium text-ink">
                  {t.profile.editProfile}: {worker.name}
                </h1>
              </div>

              <Link to={`/worker/${worker.public_id}`} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to profile
              </Link>
            </div>

            <WorkerProfileForm
              initialValues={workerToFormValues(worker)}
              submitLabel={t.profile.saveChanges}
              submittingLabel={t.onboarding.savingProfileCta}
              isSubmitting={isSaving}
              serverError={saveError}
              onSubmit={handleUpdate}
              onCancel={() => navigate(`/worker/${worker.public_id}`)}
              cancelLabel={t.profile.cancel}
            />
          </div>
        )}
      </div>
    </main>
  );
}
