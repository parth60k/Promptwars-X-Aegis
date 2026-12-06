import { useState, type FormEvent } from "react";
import { AlertCircle, Check, Loader2, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useLanguage } from "../lib/i18n";
import type { ParsedRequirement, UrgencyLevel } from "../types/api";

interface ParsedRequirementEditorProps {
  draft: ParsedRequirement;
  onChange: (next: ParsedRequirement) => void;
  onApproveAndMatch: () => void;
  onResetDraft: () => void;
  isMatching: boolean;
}

export function ParsedRequirementEditor({
  draft,
  onChange,
  onApproveAndMatch,
  onResetDraft,
  isMatching,
}: ParsedRequirementEditorProps) {
  const { t } = useLanguage();
  const d = t.discovery;
  const [skillInput, setSkillInput] = useState("");

  const addSkill = () => {
    const cleaned = skillInput.trim().toLowerCase();
    if (!cleaned) {
      return;
    }
    if (!draft.required_skills.includes(cleaned)) {
      onChange({
        ...draft,
        required_skills: [...draft.required_skills, cleaned],
      });
    }
    setSkillInput("");
  };

  const removeSkill = (target: string) => {
    onChange({
      ...draft,
      required_skills: draft.required_skills.filter((s) => s !== target),
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onApproveAndMatch();
  };

  const missingLocation = !draft.location || draft.missing_fields.includes("location");
  const missingTrade = !draft.trade && draft.required_skills.length === 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="editorial-panel mx-auto max-w-[920px] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-start gap-2.5">
          <SlidersHorizontal
            className="mt-1 h-4 w-4 shrink-0 text-accent-dark"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-serif text-xl font-medium text-ink">
              {d.reviewHeading}
            </h2>
            <p className="mt-0.5 text-sm text-muted">{d.reviewSubtitle}</p>
          </div>
        </div>

        <span className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted">
          {draft.fallback_used ? "Keyword interpretation" : t.trustLabels.aiAssisted}
        </span>
      </div>

      {draft.notice && (
        <p className="mt-3.5 text-xs leading-relaxed text-muted">{draft.notice}</p>
      )}

      {(missingLocation || missingTrade) && (
        <div className="mt-3.5 space-y-1.5 rounded-xl border border-warning-border bg-warning-surface p-3.5 text-xs font-medium text-warning">
          {missingLocation && (
            <p className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{d.missingLocationHint}</span>
            </p>
          )}
          {missingTrade && (
            <p className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{d.missingTradeHint}</span>
            </p>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="parsed-trade" className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {d.tradeFieldLabel}
          </label>
          <input
            id="parsed-trade"
            type="text"
            list="ustaad-trade-suggestions"
            value={draft.trade ?? ""}
            onChange={(e) =>
              onChange({
                ...draft,
                trade: e.target.value.trim() ? e.target.value : null,
              })
            }
            placeholder={d.tradeFieldPlaceholder}
            className="editorial-input mt-1.5 min-h-[44px] text-sm"
          />
          <datalist id="ustaad-trade-suggestions">
            <option value="plumber" />
            <option value="electrician" />
            <option value="carpenter" />
            <option value="painter" />
            <option value="mason" />
            <option value="welder" />
          </datalist>
        </div>

        <div>
          <label htmlFor="parsed-location" className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {d.locationFieldLabel}
          </label>
          <input
            id="parsed-location"
            type="text"
            value={draft.location ?? ""}
            onChange={(e) =>
              onChange({
                ...draft,
                location: e.target.value.trim() ? e.target.value : null,
              })
            }
            placeholder={d.locationFieldPlaceholder}
            className="editorial-input mt-1.5 min-h-[44px] text-sm"
          />
        </div>

        <div>
          <label htmlFor="parsed-urgency" className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {d.urgencyFieldLabel}
          </label>
          <select
            id="parsed-urgency"
            value={draft.urgency ?? ""}
            onChange={(e) => {
              const val = e.target.value as UrgencyLevel | "";
              onChange({
                ...draft,
                urgency: val === "" ? null : val,
              });
            }}
            className="editorial-input mt-1.5 min-h-[44px] text-sm"
          >
            <option value="">{d.urgencyNone}</option>
            <option value="normal">{d.urgencyNormal}</option>
            <option value="urgent">{d.urgencyUrgent}</option>
            <option value="emergency">{d.urgencyEmergency}</option>
          </select>
        </div>

        <div>
          <label htmlFor="parsed-budget" className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {d.budgetFieldLabel}
          </label>
          <input
            id="parsed-budget"
            type="number"
            min={0}
            max={1000000}
            value={draft.budget_inr ?? ""}
            onChange={(e) => {
              const raw = e.target.value.trim();
              onChange({
                ...draft,
                budget_inr: raw === "" ? null : Math.max(0, Number(raw)),
              });
            }}
            placeholder={d.budgetFieldPlaceholder}
            className="editorial-input mt-1.5 min-h-[44px] text-sm"
          />
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="parsed-category" className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {d.categoryFieldLabel}
          </label>
          <input
            id="parsed-category"
            type="text"
            value={draft.problem_category ?? ""}
            onChange={(e) =>
              onChange({
                ...draft,
                problem_category: e.target.value.trim() ? e.target.value : null,
              })
            }
            className="editorial-input mt-1.5 min-h-[44px] text-sm"
          />
        </div>

        <div>
          <label htmlFor="parsed-skill-input" className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {d.skillsFieldLabel}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="parsed-skill-input"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder={d.skillsFieldPlaceholder}
              className="editorial-input min-h-[44px] flex-1 text-sm"
            />
            <button
              type="button"
              onClick={addSkill}
              className="btn-secondary min-h-[44px] px-4"
            >
              {t.form.addSkill}
            </button>
          </div>
          {draft.required_skills.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {draft.required_skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink"
                >
                  {skill}
                  <button
                    type="button"
                    aria-label={`Remove ${skill}`}
                    onClick={() => removeSkill(skill)}
                    className="rounded p-0.5 text-muted hover:text-ink"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="parsed-summary" className="block text-xs font-semibold uppercase tracking-wide text-ink-soft">
          {d.summaryFieldLabel}
        </label>
        <textarea
          id="parsed-summary"
          rows={2}
          maxLength={500}
          value={draft.problem_summary ?? ""}
          onChange={(e) =>
            onChange({
              ...draft,
              problem_summary: e.target.value.trim() ? e.target.value : null,
            })
          }
          className="editorial-input mt-1.5 py-2.5 text-sm"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isMatching}
          className="btn-olive flex-1 sm:flex-none"
        >
          {isMatching ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {d.findingWorkersCta}
            </>
          ) : (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              {d.findWorkersCta}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isMatching}
          onClick={onResetDraft}
          className="btn-secondary"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {d.resetParseCta}
        </button>
      </div>
    </form>
  );
}
