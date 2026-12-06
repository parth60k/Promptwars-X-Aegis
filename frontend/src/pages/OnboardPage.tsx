import { useState } from "react";
import { ArrowLeft, MessageSquareQuote, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { TranscriptEditor } from "../components/TranscriptEditor";
import { VoiceRecorder } from "../components/VoiceRecorder";
import {
  WorkerProfileForm,
  type ExtractionSource,
  type WorkerFormValues,
} from "../components/WorkerProfileForm";
import { EditorialBanner, StepIndicator } from "../components/ui/Primitives";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import { saveWorkerOwnerToken } from "../lib/workerSession";
import type { WorkerCreateRequest, WorkerProfileDraft } from "../types/api";

type OnboardingStep = "capture" | "review";

export function draftToFormValues(
  draft: WorkerProfileDraft | null,
  fallbackLanguage: WorkerFormValues["preferred_language"]
): WorkerFormValues {
  return {
    name: draft?.name ?? "",
    primary_trade: draft?.primary_trade ?? "",
    skills: draft?.skills ?? [],
    experience_years:
      draft?.experience_years !== null && draft?.experience_years !== undefined
        ? String(draft.experience_years)
        : "",
    location: draft?.location ?? "",
    daily_rate_inr:
      draft?.daily_rate_inr !== null && draft?.daily_rate_inr !== undefined
        ? String(draft.daily_rate_inr)
        : "",
    phone: "",
    show_phone_publicly: false,
    bio: draft?.bio ?? "",
    preferred_language: draft?.preferred_language ?? fallbackLanguage,
  };
}

export function getPopulatedDraftFields(draft: WorkerProfileDraft | null): string[] {
  if (!draft) return [];
  const populated: string[] = [];
  if (draft.name) populated.push("name");
  if (draft.primary_trade) populated.push("primary_trade");
  if (draft.skills && draft.skills.length > 0) populated.push("skills");
  if (draft.experience_years !== null && draft.experience_years !== undefined) {
    populated.push("experience_years");
  }
  if (draft.location) populated.push("location");
  if (draft.daily_rate_inr !== null && draft.daily_rate_inr !== undefined) {
    populated.push("daily_rate_inr");
  }
  if (draft.bio) populated.push("bio");
  return populated;
}

export function OnboardPage() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [step, setStep] = useState<OnboardingStep>("capture");
  const [transcript, setTranscript] = useState("");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractionSource, setExtractionSource] = useState<ExtractionSource>("manual");
  const [extractedFields, setExtractedFields] = useState<string[]>([]);
  const [spokenLanguages, setSpokenLanguages] = useState<string[]>([]);

  const [formInitialValues, setFormInitialValues] = useState<WorkerFormValues>(() =>
    draftToFormValues(null, language)
  );
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [formKey, setFormKey] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleAppendTranscript = (spokenChunk: string) => {
    setTranscript((prev) => (prev.trim() ? `${prev.trim()} ${spokenChunk}` : spokenChunk));
  };

  const handleExtract = async () => {
    setIsExtracting(true);
    setExtractNotice(null);
    setExtractError(null);
    setSaveError(null);

    try {
      const response =
        audioBlob && audioBlob.size > 0
          ? await apiClient.voiceExtractMultipart({
              audioBlob,
              transcript,
              preferred_language: language,
            })
          : await apiClient.voiceExtract({
              transcript: transcript.trim(),
              preferred_language: language,
            });

      if (response.transcript && !transcript.trim()) {
        setTranscript(response.transcript);
      }

      setFormInitialValues(draftToFormValues(response.draft, language));
      setExtractedFields(getPopulatedDraftFields(response.draft));
      setSpokenLanguages(response.draft.spoken_languages ?? []);
      setMissingFields(response.missing_fields);
      setExtractNotice(response.notice ?? null);
      setExtractionSource(response.fallback_used ? "fallback" : "ai");
      setFormKey((k) => k + 1);
      setStep("review");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Voice extraction could not reach the server. You can enter your details manually below.";
      setExtractError(message);
      setExtractionSource("manual");
      setExtractedFields([]);
      setSpokenLanguages([]);
      setFormInitialValues(draftToFormValues(null, language));
      setMissingFields([]);
      setFormKey((k) => k + 1);
      setStep("review");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleManualEntry = () => {
    setExtractNotice(null);
    setExtractError(null);
    setSaveError(null);
    setExtractionSource("manual");
    setExtractedFields([]);
    setSpokenLanguages([]);
    setMissingFields([]);
    setFormInitialValues(draftToFormValues(null, language));
    setFormKey((k) => k + 1);
    setStep("review");
  };

  const handleSaveWorker = async (payload: WorkerCreateRequest) => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const created = await apiClient.createWorker(payload);
      saveWorkerOwnerToken(created.public_id, created.owner_access_token);
      navigate(`/worker/${created.public_id}`, {
        state: { justCreated: true },
      });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Could not save profile right now. Your entered details have been kept.";
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-[780px] px-4 py-8 md:px-6 md:py-10">
      <section className="editorial-card space-y-6 p-6 sm:p-8">
        <StepIndicator
          steps={["Speak or type intro", "Review & confirm profile"]}
          currentStep={step === "capture" ? 1 : 2}
        />

        {step === "capture" ? (
          <div className="space-y-6">
            <div>
              <p className="editorial-kicker text-accent-dark">Worker onboarding</p>
              <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-ink sm:text-[2.25rem]">
                {t.onboarding.title}
              </h1>
              <p className="mt-2 text-base leading-relaxed text-ink-soft">
                {t.onboarding.subtitle}
              </p>
            </div>

            <VoiceRecorder
              language={language}
              audioBlob={audioBlob}
              onAudioCaptured={setAudioBlob}
              onTranscriptUpdate={handleAppendTranscript}
              disabled={isExtracting}
            />

            <TranscriptEditor
              transcript={transcript}
              onChange={setTranscript}
              hasAudio={Boolean(audioBlob && audioBlob.size > 0)}
              isProcessing={isExtracting}
              onExtract={() => void handleExtract()}
              onManualEntry={handleManualEntry}
            />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="editorial-kicker text-accent-dark">
                  Worker review required
                </p>
                <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-ink">
                  {t.onboarding.reviewTitle}
                </h1>
                <p className="mt-1.5 text-base leading-relaxed text-ink-soft">
                  {t.onboarding.reviewSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep("capture")}
                disabled={isSaving}
                className="btn-secondary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t.onboarding.backToVoiceCta}
              </button>
            </div>

            {transcript.trim() && (
              <div className="rounded-r-xl border-l-2 border-accent-mid bg-subtle/60 px-4 py-3.5">
                <div className="flex items-center gap-2 editorial-kicker text-ink-soft">
                  <MessageSquareQuote className="h-3.5 w-3.5 text-accent-dark" aria-hidden="true" />
                  <span>Original transcript</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">
                  “{transcript.trim()}”
                </p>
                {spokenLanguages.length > 0 && (
                  <p className="mt-2 text-xs font-medium text-muted">
                    Languages mentioned: {spokenLanguages.join(", ")}
                  </p>
                )}
              </div>
            )}

            {extractionSource === "ai" && (
              <div className="flex items-start gap-3 rounded-xl border border-accent-mid/35 bg-accent-soft/65 px-4 py-3 text-sm text-ink">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-dark" aria-hidden="true" />
                <p>
                  <span className="font-semibold">AI-suggested draft ready: </span>
                  Fields labelled <span className="font-semibold">AI-suggested</span> were
                  extracted from your transcript. Edit any field before saving.
                </p>
              </div>
            )}

            {extractNotice && (
              <EditorialBanner tone="warning">
                <p className="font-medium">{extractNotice}</p>
              </EditorialBanner>
            )}

            {extractError && (
              <EditorialBanner tone="danger" role="alert">
                <p className="font-medium">{extractError}</p>
              </EditorialBanner>
            )}

            <WorkerProfileForm
              key={formKey}
              initialValues={formInitialValues}
              missingFields={missingFields}
              extractionSource={extractionSource}
              extractedFields={extractedFields}
              submitLabel={t.onboarding.saveProfileCta}
              submittingLabel={t.onboarding.savingProfileCta}
              isSubmitting={isSaving}
              serverError={saveError}
              onSubmit={handleSaveWorker}
            />
          </div>
        )}
      </section>
    </main>
  );
}
