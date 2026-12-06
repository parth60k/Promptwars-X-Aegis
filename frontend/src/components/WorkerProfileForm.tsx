import { useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, Plus, X } from "lucide-react";
import { useLanguage } from "../lib/i18n";
import type { SupportedLanguage, WorkerCreateRequest } from "../types/api";

const COMMON_TRADES = [
  "electrician",
  "plumber",
  "painter",
  "carpenter",
  "mason",
  "welder",
];

export type ExtractionSource = "ai" | "fallback" | "manual";

export interface WorkerFormValues {
  name: string;
  primary_trade: string;
  skills: string[];
  experience_years: string;
  location: string;
  daily_rate_inr: string;
  phone: string;
  show_phone_publicly: boolean;
  bio: string;
  preferred_language: SupportedLanguage;
}

interface WorkerProfileFormProps {
  initialValues: WorkerFormValues;
  missingFields?: string[];
  extractionSource?: ExtractionSource;
  extractedFields?: string[];
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
  serverError: string | null;
  onSubmit: (payload: WorkerCreateRequest) => Promise<void> | void;
  onCancel?: () => void;
  cancelLabel?: string;
}

export function WorkerProfileForm({
  initialValues,
  missingFields = [],
  extractionSource = "manual",
  extractedFields = [],
  submitLabel,
  submittingLabel,
  isSubmitting,
  serverError,
  onSubmit,
  onCancel,
  cancelLabel,
}: WorkerProfileFormProps) {
  const { t } = useLanguage();
  const [values, setValues] = useState<WorkerFormValues>(initialValues);
  const [skillInput, setSkillInput] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [editedFields, setEditedFields] = useState<Set<string>>(() => new Set());

  const markEdited = (field: string) => {
    setEditedFields((prev) => {
      if (prev.has(field)) return prev;
      const next = new Set(prev);
      next.add(field);
      return next;
    });
  };

  const renderFieldBadge = (field: string) => {
    if (editedFields.has(field)) {
      return (
        <span className="ml-2 inline-flex items-center rounded border border-border bg-subtle px-1.5 py-0.5 text-[11px] font-medium text-ink-soft">
          Edited
        </span>
      );
    }
    if (extractionSource !== "manual" && extractedFields.includes(field)) {
      return extractionSource === "ai" ? (
        <span className="ml-2 inline-flex items-center rounded border border-accent-mid/40 bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent-dark">
          AI-suggested
        </span>
      ) : (
        <span className="ml-2 inline-flex items-center rounded border border-border bg-subtle px-1.5 py-0.5 text-[11px] font-medium text-muted">
          Rule-extracted
        </span>
      );
    }
    return null;
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    const alreadyExists = values.skills.some(
      (s) => s.toLowerCase() === trimmed.toLowerCase()
    );
    if (!alreadyExists) {
      markEdited("skills");
      setValues((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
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
    markEdited("skills");
    setValues((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== target),
    }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const errors: Record<string, string> = {};

    if (!values.name.trim()) {
      errors.name = "Please enter the worker's name.";
    }
    if (!values.primary_trade.trim()) {
      errors.primary_trade = "Please enter or choose a primary trade.";
    }
    if (!values.location.trim()) {
      errors.location = "Please enter a locality or city.";
    }

    let expYears: number | null = null;
    if (values.experience_years.trim() !== "") {
      const parsed = Number(values.experience_years.trim());
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 70) {
        errors.experience_years = "Enter a whole number between 0 and 70.";
      } else {
        expYears = parsed;
      }
    }

    let rateInr: number | null = null;
    if (values.daily_rate_inr.trim() !== "") {
      const parsed = Number(values.daily_rate_inr.trim());
      if (!Number.isInteger(parsed) || parsed < 0) {
        errors.daily_rate_inr = "Enter a valid non-negative rate in INR.";
      } else {
        rateInr = parsed;
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const pendingSkill = skillInput.trim();
    const finalSkills =
      pendingSkill &&
      !values.skills.some((s) => s.toLowerCase() === pendingSkill.toLowerCase())
        ? [...values.skills, pendingSkill]
        : values.skills;

    void onSubmit({
      name: values.name.trim(),
      primary_trade: values.primary_trade.trim().toLowerCase(),
      skills: finalSkills,
      experience_years: expYears,
      location: values.location.trim(),
      daily_rate_inr: rateInr,
      phone: values.phone.trim() ? values.phone.trim() : null,
      show_phone_publicly: values.show_phone_publicly,
      bio: values.bio.trim() ? values.bio.trim() : null,
      preferred_language: values.preferred_language,
    });
  };

  const missingLabelMap: Record<string, string> = {
    name: t.form.nameLabel,
    primary_trade: t.form.tradeLabel,
    skills: t.form.skillsLabel,
    experience_years: t.form.experienceLabel,
    location: t.form.locationLabel,
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {missingFields.length > 0 && (
        <div className="rounded-xl border border-warning-border bg-warning-surface p-4 text-sm text-warning">
          <p className="font-semibold">{t.onboarding.missingFieldsPrompt}</p>
          <p className="mt-1">
            {missingFields.map((f) => missingLabelMap[f] ?? f).join(" · ")}
          </p>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-danger-border bg-danger-surface p-4 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="font-medium">{serverError}</p>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="worker-name" className="flex flex-wrap items-center text-sm font-semibold text-ink">
            <span>{t.form.nameLabel} *</span>
            {renderFieldBadge("name")}
          </label>
          <input
            id="worker-name"
            type="text"
            value={values.name}
            onChange={(e) => {
              markEdited("name");
              setValues((p) => ({ ...p, name: e.target.value }));
            }}
            placeholder={t.form.namePlaceholder}
            className="editorial-input mt-1.5"
          />
          {fieldErrors.name && (
            <p className="mt-1 text-sm text-danger">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label htmlFor="worker-location" className="flex flex-wrap items-center text-sm font-semibold text-ink">
            <span>{t.form.locationLabel} *</span>
            {renderFieldBadge("location")}
          </label>
          <input
            id="worker-location"
            type="text"
            value={values.location}
            onChange={(e) => {
              markEdited("location");
              setValues((p) => ({ ...p, location: e.target.value }));
            }}
            placeholder={t.form.locationPlaceholder}
            className="editorial-input mt-1.5"
          />
          {fieldErrors.location && (
            <p className="mt-1 text-sm text-danger">{fieldErrors.location}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="worker-trade" className="flex flex-wrap items-center text-sm font-semibold text-ink">
          <span>{t.form.tradeLabel} *</span>
          {renderFieldBadge("primary_trade")}
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          {COMMON_TRADES.map((trade) => {
            const active = values.primary_trade.trim().toLowerCase() === trade;
            return (
              <button
                key={trade}
                type="button"
                onClick={() => {
                  markEdited("primary_trade");
                  setValues((p) => ({ ...p, primary_trade: trade }));
                }}
                className={`min-h-[42px] rounded-lg border px-3.5 text-sm font-medium capitalize transition-colors ${
                  active
                    ? "border-accent bg-accent text-[#FEFDF9]"
                    : "border-border bg-subtle/60 text-ink-soft hover:bg-subtle hover:text-ink"
                }`}
              >
                {trade}
              </button>
            );
          })}
        </div>
        <input
          id="worker-trade"
          type="text"
          value={values.primary_trade}
          onChange={(e) => {
            markEdited("primary_trade");
            setValues((p) => ({ ...p, primary_trade: e.target.value }));
          }}
          placeholder={t.form.tradePlaceholder}
          className="editorial-input mt-2.5"
        />
        {fieldErrors.primary_trade && (
          <p className="mt-1 text-sm text-danger">{fieldErrors.primary_trade}</p>
        )}
      </div>

      <div>
        <label htmlFor="worker-skill-input" className="flex flex-wrap items-center text-sm font-semibold text-ink">
          <span>
            {t.form.skillsLabel}{" "}
            <span className="font-normal text-muted">({t.form.optionalTag})</span>
          </span>
          {renderFieldBadge("skills")}
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="worker-skill-input"
            type="text"
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={handleSkillKeyDown}
            placeholder={t.form.skillsPlaceholder}
            className="editorial-input flex-1"
          />
          <button type="button" onClick={addSkill} className="btn-secondary px-4">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t.form.addSkill}
          </button>
        </div>
        {values.skills.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {values.skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-subtle/65 px-3 py-1.5 text-sm font-medium text-ink"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  className="rounded p-0.5 text-muted hover:bg-sand/50 hover:text-ink"
                  aria-label={`Remove ${skill}`}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="worker-experience" className="flex flex-wrap items-center text-sm font-semibold text-ink">
            <span>
              {t.form.experienceLabel}{" "}
              <span className="font-normal text-muted">({t.form.optionalTag})</span>
            </span>
            {renderFieldBadge("experience_years")}
          </label>
          <input
            id="worker-experience"
            type="number"
            min={0}
            max={70}
            value={values.experience_years}
            onChange={(e) => {
              markEdited("experience_years");
              setValues((p) => ({ ...p, experience_years: e.target.value }));
            }}
            placeholder={t.form.experiencePlaceholder}
            className="editorial-input mt-1.5"
          />
          {fieldErrors.experience_years && (
            <p className="mt-1 text-sm text-danger">{fieldErrors.experience_years}</p>
          )}
        </div>

        <div>
          <label htmlFor="worker-rate" className="flex flex-wrap items-center text-sm font-semibold text-ink">
            <span>
              {t.form.rateLabel}{" "}
              <span className="font-normal text-muted">({t.form.optionalTag})</span>
            </span>
            {renderFieldBadge("daily_rate_inr")}
          </label>
          <input
            id="worker-rate"
            type="number"
            min={0}
            value={values.daily_rate_inr}
            onChange={(e) => {
              markEdited("daily_rate_inr");
              setValues((p) => ({ ...p, daily_rate_inr: e.target.value }));
            }}
            placeholder={t.form.ratePlaceholder}
            className="editorial-input mt-1.5"
          />
          {fieldErrors.daily_rate_inr && (
            <p className="mt-1 text-sm text-danger">{fieldErrors.daily_rate_inr}</p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="worker-phone" className="block text-sm font-semibold text-ink">
            {t.form.phoneLabel}{" "}
            <span className="font-normal text-muted">({t.form.optionalTag})</span>
          </label>
          <input
            id="worker-phone"
            type="tel"
            value={values.phone}
            onChange={(e) => setValues((p) => ({ ...p, phone: e.target.value }))}
            placeholder={t.form.phonePlaceholder}
            className="editorial-input mt-1.5"
          />
        </div>

        <div>
          <label htmlFor="worker-language" className="block text-sm font-semibold text-ink">
            {t.form.languageLabel}
          </label>
          <select
            id="worker-language"
            value={values.preferred_language}
            onChange={(e) =>
              setValues((p) => ({
                ...p,
                preferred_language: e.target.value as SupportedLanguage,
              }))
            }
            className="editorial-input mt-1.5"
          >
            <option value="en">English (EN)</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="mr">Marathi (मराठी)</option>
          </select>
        </div>
      </div>

      <div className="editorial-panel p-4">
        <label className="flex min-h-[40px] cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={values.show_phone_publicly}
            onChange={(e) =>
              setValues((p) => ({ ...p, show_phone_publicly: e.target.checked }))
            }
            className="mt-1 h-5 w-5 rounded border-border-strong accent-accent"
          />
          <span>
            <span className="block text-sm font-semibold text-ink">
              {t.form.showPhoneLabel}
            </span>
            <span className="mt-0.5 block text-sm text-muted">
              {t.form.showPhoneHint}
            </span>
          </span>
        </label>
      </div>

      <div>
        <label htmlFor="worker-bio" className="flex flex-wrap items-center text-sm font-semibold text-ink">
          <span>
            {t.form.bioLabel}{" "}
            <span className="font-normal text-muted">({t.form.optionalTag})</span>
          </span>
          {renderFieldBadge("bio")}
        </label>
        <textarea
          id="worker-bio"
          rows={3}
          value={values.bio}
          onChange={(e) => {
            markEdited("bio");
            setValues((p) => ({ ...p, bio: e.target.value }));
          }}
          placeholder={t.form.bioPlaceholder}
          className="editorial-input mt-1.5 py-3"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row">
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-olive flex-1"
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="btn-secondary"
          >
            {cancelLabel ?? t.profile.cancel}
          </button>
        )}
      </div>
    </form>
  );
}
