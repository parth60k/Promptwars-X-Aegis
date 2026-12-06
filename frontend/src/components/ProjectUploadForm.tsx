import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  FileEdit,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { StepIndicator } from "./ui/Primitives";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import type { ProjectOwnerResponse } from "../types/api";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILES = 6;
const MAX_BYTES = 8 * 1024 * 1024;
const COMMON_TRADES = [
  "electrician",
  "plumber",
  "painter",
  "carpenter",
  "mason",
  "welder",
];

interface SelectedImageItem {
  id: string;
  file: File;
  previewUrl: string;
}

interface ProjectUploadFormProps {
  workerPublicId: string;
  defaultTrade: string;
  onSaved: (project: ProjectOwnerResponse) => void;
  onCancel: () => void;
}

export function ProjectUploadForm({
  workerPublicId,
  defaultTrade,
  onSaved,
  onCancel,
}: ProjectUploadFormProps) {
  const { t } = useLanguage();
  const pf = t.portfolioForm;

  const [step, setStep] = useState<"evidence" | "review">("evidence");
  const [images, setImages] = useState<SelectedImageItem[]>([]);
  const [beforeImage, setBeforeImage] = useState<SelectedImageItem | null>(null);
  const [afterImage, setAfterImage] = useState<SelectedImageItem | null>(null);
  const [showBeforeAfter, setShowBeforeAfter] = useState(false);

  const [workerContext, setWorkerContext] = useState("");
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  const [isSuggesting, setIsSuggesting] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiAssisted, setAiAssisted] = useState(false);

  const [title, setTitle] = useState("");
  const [tradeTag, setTradeTag] = useState(defaultTrade);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [description, setDescription] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const allPreviewUrls = useMemo(() => {
    const urls = images.map((i) => i.previewUrl);
    if (beforeImage) urls.push(beforeImage.previewUrl);
    if (afterImage) urls.push(afterImage.previewUrl);
    return urls;
  }, [images, beforeImage, afterImage]);

  useEffect(() => {
    return () => {
      allPreviewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [allPreviewUrls]);

  const validateClientFile = (file: File): string | null => {
    if (file.type && !ALLOWED_TYPES.has(file.type.toLowerCase())) {
      return `"${file.name}" is not a supported JPEG, PNG, or WebP image.`;
    }
    if (file.size === 0) {
      return `"${file.name}" is empty.`;
    }
    if (file.size > MAX_BYTES) {
      return `"${file.name}" exceeds the 8 MB upload limit.`;
    }
    return null;
  };

  const handleMainImagesChange = (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (fileList.length === 0) return;

    setEvidenceError(null);
    if (images.length + fileList.length > MAX_FILES) {
      setEvidenceError(`You can upload at most ${MAX_FILES} project photos.`);
      return;
    }

    const nextItems: SelectedImageItem[] = [];
    for (const file of fileList) {
      const err = validateClientFile(file);
      if (err) {
        nextItems.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        setEvidenceError(err);
        return;
      }
      nextItems.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    setImages((prev) => [...prev, ...nextItems]);
  };

  const removeMainImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleOptionalPairChange = (
    kind: "before" | "after",
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const err = validateClientFile(file);
    if (err) {
      setEvidenceError(err);
      return;
    }

    setEvidenceError(null);
    const nextItem: SelectedImageItem = {
      id: `${kind}-${file.name}-${Date.now()}`,
      file,
      previewUrl: URL.createObjectURL(file),
    };

    if (kind === "before") {
      if (beforeImage) URL.revokeObjectURL(beforeImage.previewUrl);
      setBeforeImage(nextItem);
    } else {
      if (afterImage) URL.revokeObjectURL(afterImage.previewUrl);
      setAfterImage(nextItem);
    }
  };

  const handleSuggestWithAi = async () => {
    if (images.length === 0) {
      setEvidenceError("Please select at least one project photo first.");
      return;
    }

    setEvidenceError(null);
    setSaveError(null);
    setAiNotice(null);
    setIsSuggesting(true);

    try {
      const suggestion = await apiClient.suggestMetadataFromUpload({
        image: images[0].file,
        worker_context: workerContext,
        trade_hint: defaultTrade,
      });

      setTitle(suggestion.title);
      setTradeTag(suggestion.trade_tag || defaultTrade);
      setSkills(suggestion.skills);
      setDescription(suggestion.description);
      setAiAssisted(!suggestion.fallback_used);
      setAiNotice(suggestion.notice ?? null);
      setFieldErrors({});
      setStep("review");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "AI suggestion is currently unreachable. Enter project details manually below.";
      setAiNotice(message);
      setAiAssisted(false);
      if (!title.trim() && workerContext.trim()) {
        setTitle(workerContext.trim().slice(0, 80));
      }
      if (!description.trim() && workerContext.trim()) {
        setDescription(workerContext.trim());
      }
      setStep("review");
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleManualReview = () => {
    if (images.length === 0) {
      setEvidenceError("Please select at least one project photo first.");
      return;
    }
    setEvidenceError(null);
    setSaveError(null);
    setAiNotice(null);
    setAiAssisted(false);
    setTradeTag((prev) => prev || defaultTrade);
    if (!description.trim() && workerContext.trim()) {
      setDescription(workerContext.trim());
    }
    setFieldErrors({});
    setStep("review");
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setSkillInput("");
  };

  const handleSkillKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addSkill();
    }
  };

  const removeSkill = (target: string) => {
    setSkills((prev) => prev.filter((s) => s !== target));
  };

  const handleSaveProject = async (event: FormEvent) => {
    event.preventDefault();
    const errors: Record<string, string> = {};

    if (images.length === 0) {
      errors.images = "At least one project photo is required.";
    }
    if (!title.trim()) {
      errors.title = "Please enter a project title.";
    }
    if (!tradeTag.trim()) {
      errors.tradeTag = "Please select or enter a trade category.";
    }
    if (!description.trim()) {
      errors.description = "Please enter a short description of the work.";
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const pendingSkill = skillInput.trim();
    const finalSkills =
      pendingSkill &&
      !skills.some((s) => s.toLowerCase() === pendingSkill.toLowerCase())
        ? [...skills, pendingSkill]
        : skills;

    const formData = new FormData();
    images.forEach((item) => {
      formData.append("images", item.file);
    });
    if (beforeImage) {
      formData.append("before_image", beforeImage.file);
    }
    if (afterImage) {
      formData.append("after_image", afterImage.file);
    }
    formData.append("title", title.trim());
    formData.append("trade_tag", tradeTag.trim().toLowerCase());
    formData.append("description", description.trim());
    if (workerContext.trim()) {
      formData.append("worker_context", workerContext.trim());
    }
    formData.append("skills", JSON.stringify(finalSkills));
    formData.append("ai_assisted", String(aiAssisted));

    setIsSaving(true);
    setSaveError(null);

    try {
      const created = await apiClient.createWorkerProject(workerPublicId, formData);
      onSaved(created);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Upload failed. Your photos and details are still here — please try again.";
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="editorial-panel space-y-5 p-5 sm:p-6">
      <StepIndicator
        steps={["Add photos & context", "Review details & save"]}
        currentStep={step === "evidence" ? 1 : 2}
      />

      {step === "evidence" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-medium text-ink">{pf.heading}</h3>
              <p className="mt-1 text-sm text-ink-soft">{pf.subheading}</p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={isSuggesting}
              className="btn-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {t.profile.cancel}
            </button>
          </div>

          {evidenceError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-danger-border bg-danger-surface p-4 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="font-medium">{evidenceError}</p>
            </div>
          )}

          <div>
            <label
              htmlFor="project-photos-input"
              className="block text-sm font-semibold text-ink"
            >
              {pf.photosLabel} *
            </label>
            <p className="mt-0.5 text-xs text-muted">{pf.photosHint}</p>

            <label
              htmlFor="project-photos-input"
              className="mt-2 flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-strong bg-surface px-4 py-6 text-center transition-colors hover:border-accent-mid hover:bg-canvas"
            >
              <ImagePlus className="h-7 w-7 text-accent-dark" aria-hidden="true" />
              <span className="mt-2 text-sm font-semibold text-ink">
                Choose photos from device
              </span>
              <span className="mt-1 text-xs text-muted">
                {images.length} / {MAX_FILES} selected
              </span>
              <input
                id="project-photos-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleMainImagesChange}
                disabled={isSuggesting}
                className="sr-only"
              />
            </label>

            {images.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((item, idx) => (
                  <div
                    key={item.id}
                    className="relative overflow-hidden rounded-xl border border-border bg-surface"
                  >
                    <img
                      src={item.previewUrl}
                      alt={`Selected work preview ${idx + 1}`}
                      className="h-32 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeMainImage(item.id)}
                      disabled={isSuggesting}
                      aria-label={`Remove photo ${idx + 1}`}
                      className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-ink/80 text-[#FEFDF9] hover:bg-ink"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border bg-surface p-3.5">
            <button
              type="button"
              onClick={() => setShowBeforeAfter((v) => !v)}
              className="flex min-h-[42px] w-full items-center justify-between px-1 text-sm font-semibold text-ink"
            >
              <span>{pf.beforeAfterToggle}</span>
              {showBeforeAfter ? (
                <ChevronUp className="h-4 w-4 text-muted" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
              )}
            </button>

            {showBeforeAfter && (
              <div className="mt-3 grid gap-4 border-t border-border pt-3.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="before-photo-input"
                    className="block text-sm font-medium text-ink"
                  >
                    {pf.beforeLabel}
                  </label>
                  <input
                    id="before-photo-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleOptionalPairChange("before", e)}
                    disabled={isSuggesting}
                    className="mt-1.5 block w-full text-sm text-muted file:mr-3 file:min-h-[40px] file:rounded-lg file:border file:border-border file:bg-subtle file:px-3 file:text-sm file:font-semibold file:text-ink"
                  />
                  {beforeImage && (
                    <div className="relative mt-2 overflow-hidden rounded-xl border border-border">
                      <img
                        src={beforeImage.previewUrl}
                        alt="Before work preview"
                        className="h-28 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(beforeImage.previewUrl);
                          setBeforeImage(null);
                        }}
                        aria-label="Remove before photo"
                        className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink/80 text-[#FEFDF9]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="after-photo-input"
                    className="block text-sm font-medium text-ink"
                  >
                    {pf.afterLabel}
                  </label>
                  <input
                    id="after-photo-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleOptionalPairChange("after", e)}
                    disabled={isSuggesting}
                    className="mt-1.5 block w-full text-sm text-muted file:mr-3 file:min-h-[40px] file:rounded-lg file:border file:border-border file:bg-subtle file:px-3 file:text-sm file:font-semibold file:text-ink"
                  />
                  {afterImage && (
                    <div className="relative mt-2 overflow-hidden rounded-xl border border-border">
                      <img
                        src={afterImage.previewUrl}
                        alt="After work preview"
                        className="h-28 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(afterImage.previewUrl);
                          setAfterImage(null);
                        }}
                        aria-label="Remove after photo"
                        className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink/80 text-[#FEFDF9]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="project-worker-context"
              className="block text-sm font-semibold text-ink"
            >
              {pf.contextLabel}
            </label>
            <textarea
              id="project-worker-context"
              rows={3}
              value={workerContext}
              onChange={(e) => setWorkerContext(e.target.value)}
              disabled={isSuggesting}
              placeholder={pf.contextPlaceholder}
              className="editorial-input mt-1.5 py-3"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => void handleSuggestWithAi()}
              disabled={isSuggesting || images.length === 0}
              className="btn-olive flex-1"
            >
              {isSuggesting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {isSuggesting ? pf.suggestingAiCta : pf.suggestAiCta}
            </button>

            <button
              type="button"
              onClick={handleManualReview}
              disabled={isSuggesting || images.length === 0}
              className="btn-secondary"
            >
              <FileEdit className="h-4 w-4" aria-hidden="true" />
              {pf.manualCta}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSaveProject} noValidate className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-serif text-xl font-medium text-ink">{pf.reviewHeading}</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep("evidence")}
                disabled={isSaving}
                className="btn-secondary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {pf.backToPhotosCta}
              </button>
              <button
                type="button"
                onClick={onCancel}
                disabled={isSaving}
                className="btn-secondary"
              >
                {t.profile.cancel}
              </button>
            </div>
          </div>

          {aiAssisted && (
            <div className="flex items-start gap-3 rounded-xl border border-accent-mid/35 bg-accent-soft/65 p-4 text-sm text-ink">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-dark" aria-hidden="true" />
              <p className="font-medium">{pf.aiSuggestionBanner}</p>
            </div>
          )}

          {aiNotice && (
            <div className="flex items-start gap-3 rounded-xl border border-warning-border bg-warning-surface p-4 text-sm text-warning">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="font-medium">{aiNotice}</p>
            </div>
          )}

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-danger-border bg-danger-surface p-4 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="font-medium">{saveError}</p>
            </div>
          )}

          {images.length > 0 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((item, idx) => (
                <img
                  key={item.id}
                  src={item.previewUrl}
                  alt={`Project photo ${idx + 1}`}
                  className="h-24 w-32 shrink-0 rounded-xl border border-border object-cover"
                />
              ))}
            </div>
          )}

          {workerContext.trim() && (
            <div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm text-muted">
              <span className="font-semibold text-ink">
                {pf.preservedContextLabel}:{" "}
              </span>
              {workerContext.trim()}
            </div>
          )}

          <div>
            <label htmlFor="project-title" className="block text-sm font-semibold text-ink">
              {pf.titleLabel} *
            </label>
            <input
              id="project-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSaving}
              placeholder={pf.titlePlaceholder}
              className="editorial-input mt-1.5"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.title}</p>
            )}
          </div>

          <div>
            <label htmlFor="project-trade" className="block text-sm font-semibold text-ink">
              {pf.tradeLabel} *
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {COMMON_TRADES.map((trade) => {
                const active = tradeTag.trim().toLowerCase() === trade;
                return (
                  <button
                    key={trade}
                    type="button"
                    onClick={() => setTradeTag(trade)}
                    disabled={isSaving}
                    className={`min-h-[42px] rounded-lg border px-3.5 text-sm font-medium capitalize transition-colors ${
                      active
                        ? "border-accent bg-accent text-[#FEFDF9]"
                        : "border-border bg-surface text-ink-soft hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    {trade}
                  </button>
                );
              })}
            </div>
            <input
              id="project-trade"
              type="text"
              value={tradeTag}
              onChange={(e) => setTradeTag(e.target.value)}
              disabled={isSaving}
              className="editorial-input mt-2.5"
            />
            {fieldErrors.tradeTag && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.tradeTag}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-skill-input"
              className="block text-sm font-semibold text-ink"
            >
              {pf.skillsLabel}
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="project-skill-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={handleSkillKeyDown}
                disabled={isSaving}
                placeholder={pf.skillsPlaceholder}
                className="editorial-input flex-1"
              />
              <button
                type="button"
                onClick={addSkill}
                disabled={isSaving}
                className="btn-secondary px-4"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t.form.addSkill}
              </button>
            </div>
            {skills.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="rounded p-0.5 text-muted hover:bg-subtle hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block text-sm font-semibold text-ink"
            >
              {pf.descriptionLabel} *
            </label>
            <textarea
              id="project-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSaving}
              placeholder={pf.descriptionPlaceholder}
              className="editorial-input mt-1.5 py-3"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.description}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="btn-olive w-full"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? pf.savingProjectCta : pf.saveProjectCta}
          </button>
        </form>
      )}
    </div>
  );
}
