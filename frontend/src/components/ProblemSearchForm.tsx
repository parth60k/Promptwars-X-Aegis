import type { FormEvent } from "react";
import { Clock, Loader2, MapPin, Search, X } from "lucide-react";
import { useLanguage } from "../lib/i18n";
import type { UrgencyLevel } from "../types/api";
import { SearchExampleChips } from "./SearchExampleChips";

interface ProblemSearchFormProps {
  query: string;
  onQueryChange: (value: string) => void;
  locationFilter?: string;
  onLocationFilterChange?: (value: string) => void;
  urgencyFilter?: UrgencyLevel | "";
  onUrgencyFilterChange?: (value: UrgencyLevel | "") => void;
  onSubmit: () => void;
  onClear: () => void;
  isParsing: boolean;
  error: string | null;
}

export function ProblemSearchForm({
  query,
  onQueryChange,
  locationFilter = "",
  onLocationFilterChange,
  urgencyFilter = "",
  onUrgencyFilterChange,
  onSubmit,
  onClear,
  isParsing,
  error,
}: ProblemSearchFormProps) {
  const { t } = useLanguage();
  const d = t.discovery;

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  const hasAnyInput =
    query.trim().length > 0 ||
    locationFilter.trim().length > 0 ||
    urgencyFilter !== "";

  return (
    <section className="mx-auto max-w-[920px] pt-2 sm:pt-4">
      <div className="max-w-2xl">
        <p className="editorial-kicker text-accent-dark">{d.eyebrow}</p>
        <h1 className="mt-3 font-serif text-[2.15rem] font-medium leading-[1.08] tracking-tight text-ink sm:text-[2.85rem]">
          {d.title}
        </h1>
        <p className="mt-3.5 text-base leading-relaxed text-ink-soft sm:text-[1.0625rem]">
          {d.subtitle}
        </p>
      </div>

      <form
        onSubmit={handleFormSubmit}
        className="mt-7 rounded-[20px] border border-border-strong/80 bg-surface p-5 shadow-elevated sm:p-7"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="customer-problem-query"
              className="text-sm font-semibold text-ink"
            >
              {d.queryLabel}
            </label>
            <span className="font-mono text-[11px] text-muted">
              {query.length}/1000
            </span>
          </div>

          <textarea
            id="customer-problem-query"
            rows={3}
            maxLength={1000}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={d.queryPlaceholder}
            className="mt-2.5 w-full resize-y rounded-xl border border-border bg-canvas/55 px-4 py-3.5 text-base leading-relaxed text-ink placeholder:text-muted/70 transition-colors focus:border-accent-mid focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent-mid/15 sm:text-[1.05rem]"
          />
        </div>

        {error && (
          <p role="alert" className="mt-2.5 text-sm font-medium text-danger">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 gap-2.5 sm:grid-cols-2">
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="search-locality-filter"
                type="text"
                aria-label={d.locationFieldLabel}
                value={locationFilter}
                onChange={(e) => onLocationFilterChange?.(e.target.value)}
                placeholder={d.quickLocationPlaceholder}
                className="min-h-[46px] w-full rounded-lg border border-border bg-canvas/55 pl-10 pr-3 text-sm text-ink placeholder:text-muted/75 focus:border-accent-mid focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent-mid/15"
              />
            </div>

            <div className="relative">
              <Clock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <select
                id="search-urgency-filter"
                aria-label={d.quickUrgencyLabel}
                value={urgencyFilter}
                onChange={(e) =>
                  onUrgencyFilterChange?.(e.target.value as UrgencyLevel | "")
                }
                className="min-h-[46px] w-full rounded-lg border border-border bg-canvas/55 pl-10 pr-3 text-sm text-ink focus:border-accent-mid focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent-mid/15"
              >
                <option value="">
                  {d.quickUrgencyLabel}: {d.urgencyNone}
                </option>
                <option value="normal">{d.urgencyNormal}</option>
                <option value="urgent">{d.urgencyUrgent}</option>
                <option value="emergency">{d.urgencyEmergency}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {hasAnyInput && (
              <button
                type="button"
                disabled={isParsing}
                onClick={onClear}
                className="btn-secondary min-h-[46px] px-3.5"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {d.clearCta}
              </button>
            )}

            <button
              type="submit"
              disabled={isParsing || !query.trim()}
              className="btn-olive min-h-[46px] flex-1 px-6 sm:flex-none"
            >
              {isParsing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {d.parsingCta}
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  {d.parseCta}
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      <div className="mt-4 px-1">
        <SearchExampleChips
          heading={d.examplesHeading}
          disabled={isParsing}
          onSelectExample={(exampleQuery) => onQueryChange(exampleQuery)}
        />
      </div>
    </section>
  );
}
