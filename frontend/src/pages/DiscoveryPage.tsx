import { useState } from "react";
import { ArrowRight, SearchX } from "lucide-react";
import { Link } from "react-router-dom";
import { ParsedRequirementEditor } from "../components/ParsedRequirementEditor";
import { ProblemSearchForm } from "../components/ProblemSearchForm";
import { WorkerMatchCard } from "../components/WorkerMatchCard";
import { EditorialBanner } from "../components/ui/Primitives";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import type {
  DiscoveryMatchResponse,
  ParsedRequirement,
  UrgencyLevel,
} from "../types/api";

export function DiscoveryPage() {
  const { t } = useLanguage();
  const d = t.discovery;

  const [query, setQuery] = useState("");
  const [quickLocation, setQuickLocation] = useState("");
  const [quickUrgency, setQuickUrgency] = useState<UrgencyLevel | "">("");

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [initialParsed, setInitialParsed] = useState<ParsedRequirement | null>(null);
  const [draftParsed, setDraftParsed] = useState<ParsedRequirement | null>(null);

  const [isMatching, setIsMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchResponse, setMatchResponse] = useState<DiscoveryMatchResponse | null>(null);

  const runMatch = async (requirement: ParsedRequirement) => {
    setIsMatching(true);
    setMatchError(null);
    try {
      const response = await apiClient.matchWorkers({
        original_query: requirement.original_query || query.trim() || null,
        trade: requirement.trade,
        required_skills: requirement.required_skills,
        problem_category: requirement.problem_category,
        problem_summary: requirement.problem_summary,
        location: requirement.location,
        urgency: requirement.urgency,
        budget_min_inr: requirement.budget_min_inr,
        budget_inr: requirement.budget_inr,
      });
      setMatchResponse(response);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Matching failed. Please check your connection and try again.";
      setMatchError(message);
    } finally {
      setIsMatching(false);
    }
  };

  const handleParseAndMatch = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setParseError("Please describe the problem you need help with.");
      return;
    }

    setIsParsing(true);
    setParseError(null);
    setMatchError(null);

    try {
      const parsed = await apiClient.parseQuery(trimmed);
      const mergedLocation = quickLocation.trim() || parsed.location;
      const mergedUrgency = quickUrgency || parsed.urgency;
      const mergedMissing = parsed.missing_fields.filter(
        (field) => !(field === "location" && mergedLocation)
      );
      const merged: ParsedRequirement = {
        ...parsed,
        location: mergedLocation,
        urgency: mergedUrgency,
        missing_fields: mergedMissing,
      };
      setInitialParsed(merged);
      setDraftParsed(merged);
      setIsParsing(false);
      await runMatch(merged);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.detail
          : "Could not analyze the request. Please check your connection and retry.";
      setParseError(message);
      setIsParsing(false);
    }
  };

  const handleClear = () => {
    setQuery("");
    setQuickLocation("");
    setQuickUrgency("");
    setParseError(null);
    setInitialParsed(null);
    setDraftParsed(null);
    setMatchError(null);
    setMatchResponse(null);
  };

  const handleBroadenLocation = async () => {
    if (!draftParsed) return;
    const broadened: ParsedRequirement = {
      ...draftParsed,
      location: null,
    };
    setDraftParsed(broadened);
    setQuickLocation("");
    await runMatch(broadened);
  };

  return (
    <main className="mx-auto max-w-[1140px] space-y-8 px-4 py-8 md:px-8 md:py-10">
      <ProblemSearchForm
        query={query}
        onQueryChange={setQuery}
        locationFilter={quickLocation}
        onLocationFilterChange={setQuickLocation}
        urgencyFilter={quickUrgency}
        onUrgencyFilterChange={setQuickUrgency}
        onSubmit={() => void handleParseAndMatch()}
        onClear={handleClear}
        isParsing={isParsing || isMatching}
        error={parseError}
      />

      {draftParsed && (
        <ParsedRequirementEditor
          draft={draftParsed}
          onChange={(next) => setDraftParsed(next)}
          onApproveAndMatch={() => void runMatch(draftParsed)}
          onResetDraft={() => {
            if (initialParsed) {
              setDraftParsed(initialParsed);
            }
          }}
          isMatching={isMatching}
        />
      )}

      {matchError && (
        <div className="mx-auto max-w-[920px]">
          <EditorialBanner tone="danger" role="alert">
            <p className="font-medium">{matchError}</p>
          </EditorialBanner>
        </div>
      )}

      {matchResponse && (
        <section className="mx-auto max-w-[920px] space-y-5 pt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
            <h2 className="font-serif text-2xl font-medium text-ink sm:text-[1.75rem]">
              {d.resultsHeading}
            </h2>
            <span className="text-sm font-medium text-muted">
              {matchResponse.matches.length}{" "}
              {matchResponse.matches.length === 1 ? "profile" : "profiles"}
            </span>
          </div>

          {!matchResponse.location_considered && !matchResponse.no_match && (
            <EditorialBanner tone="info">
              <p>{d.noLocationDisclosure}</p>
            </EditorialBanner>
          )}

          {matchResponse.demo_data_included && (
            <EditorialBanner tone="warning">
              <p className="font-medium">{d.demoResultsBanner}</p>
            </EditorialBanner>
          )}

          {matchResponse.no_match ? (
            <div className="editorial-card px-6 py-10 text-center sm:px-10">
              <SearchX
                className="mx-auto h-9 w-9 text-muted"
                aria-hidden="true"
              />
              <h3 className="mt-4 font-serif text-2xl font-medium text-ink">
                {d.noMatchTitle}
              </h3>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
                {matchResponse.empty_reason || d.noMatchHint}
              </p>
              <p className="mx-auto mt-2 max-w-lg text-xs text-muted">
                {d.noMatchHint}
              </p>
              {draftParsed?.location && (
                <button
                  type="button"
                  onClick={() => void handleBroadenLocation()}
                  disabled={isMatching}
                  className="btn-secondary mt-5"
                >
                  Search without “{draftParsed.location}” filter
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {matchResponse.matches.map((match) => (
                <WorkerMatchCard key={match.worker_public_id} match={match} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="mx-auto max-w-[920px] pt-2">
        <div className="editorial-panel flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="editorial-kicker">For skilled workers</p>
            <p className="mt-1 font-serif text-xl font-medium text-ink">
              {d.workerBannerPrompt}
            </p>
          </div>
          <Link to="/onboard" className="btn-secondary">
            {d.workerBannerCta}
            <ArrowRight className="h-4 w-4 text-accent-dark" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
