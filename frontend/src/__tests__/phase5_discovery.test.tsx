import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AppFooter } from "../components/AppFooter";
import { AppHeader } from "../components/AppHeader";
import { ParsedRequirementEditor } from "../components/ParsedRequirementEditor";
import { SearchExampleChips } from "../components/SearchExampleChips";
import { WorkerMatchCard } from "../components/WorkerMatchCard";
import { LanguageProvider } from "../lib/i18n";
import { DiscoveryPage } from "../pages/DiscoveryPage";
import { OnboardPage } from "../pages/OnboardPage";
import { PhasePlaceholderPage } from "../pages/PhasePlaceholderPage";
import type { ParsedRequirement, WorkerMatchItem } from "../types/api";

test("SearchExampleChips renders problem-first demo scenario examples", () => {
  const html = renderToStaticMarkup(
    <SearchExampleChips heading="Try an everyday example" onSelectExample={() => {}} />
  );
  assert.match(html, /Pipe leak near Akurdi/);
  assert.match(html, /Switchboard repair near Nigdi/);
  assert.match(html, /AC gas refilling in Nashik/);
});

test("ParsedRequirementEditor renders editable fields and missing-location hint honestly", () => {
  const draft: ParsedRequirement = {
    original_query: "Water is leaking behind shower tiles",
    trade: "plumber",
    required_skills: ["pipe repair"],
    problem_category: "Plumbing & leak repair",
    problem_summary: "Water is leaking behind shower tiles",
    location: null,
    urgency: null,
    budget_min_inr: null,
    budget_inr: null,
    missing_fields: ["location"],
    fallback_used: true,
    notice: "Parsed with local rule-based fallback.",
  };

  const html = renderToStaticMarkup(
    <LanguageProvider>
      <ParsedRequirementEditor
        draft={draft}
        onChange={() => {}}
        onApproveAndMatch={() => {}}
        onResetDraft={() => {}}
        isMatching={false}
      />
    </LanguageProvider>
  );

  assert.match(html, /Interpreted work brief/);
  assert.match(html, /No locality was detected/);
  assert.match(html, /pipe repair/);
  assert.match(html, /Find suitable workers/);
});

test("WorkerMatchCard separates confirmed vs submitted evidence and respects phone privacy", () => {
  const matchPrivatePhone: WorkerMatchItem = {
    worker_public_id: "US-1005",
    name: "Kavita Shinde",
    primary_trade: "electrician",
    location: "Akurdi",
    skills: ["ceiling fan installation", "switchboard repair"],
    matched_skills: ["switchboard repair"],
    experience_years: null,
    daily_rate_inr: 850,
    confirmed_project_count: 1,
    submitted_project_count: 1,
    phone: null,
    show_phone_publicly: false,
    is_demo: true,
    score: 84,
    score_breakdown: {
      trade_skill_score: 85,
      evidence_score: 85,
      location_score: 65,
      confirmed_history_score: 75,
      experience_score: 0,
    },
    reasons: [
      "Primary trade matches electrician; lists relevant skills (switchboard repair).",
      "Located in nearby Akurdi (same Pimpri-Chinchwad / Pune area; exact distance not calculated).",
    ],
    evidence_project_ids: ["PRJ-5001", "PRJ-5002"],
    relevant_projects: [
      {
        public_project_id: "PRJ-5001",
        title: "Modular Switchboard & Ceiling Fan Upgrade",
        trade_tag: "electrician",
        status: "CLIENT_CONFIRMED",
        image_path: "/uploads/demo/kavita-switchboard.svg",
        matched_terms: ["switchboard repair"],
      },
      {
        public_project_id: "PRJ-5002",
        title: "Shop MCB Check",
        trade_tag: "electrician",
        status: "SUBMITTED",
        image_path: null,
        matched_terms: ["mcb"],
      },
    ],
  };

  const html = renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <WorkerMatchCard match={matchPrivatePhone} />
      </MemoryRouter>
    </LanguageProvider>
  );

  assert.match(html, /Kavita Shinde/);
  assert.match(html, /Simulated demo/);
  assert.match(html, /84\/100/);
  assert.match(html, /href="\/worker\/US-1005\/public"/);
  assert.match(html, /Client confirmed/);
  assert.match(html, /Worker submitted/);
  assert.doesNotMatch(html, /tel:/);
  assert.doesNotMatch(html, /wa\.me/);
});

test("WorkerMatchCard renders Call and WhatsApp actions only when show_phone_publicly is true", () => {
  const matchPublicPhone: WorkerMatchItem = {
    worker_public_id: "US-1002",
    name: "Santosh Jadhav",
    primary_trade: "plumber",
    location: "Nigdi",
    skills: ["pipe repair", "bathroom fitting"],
    matched_skills: ["pipe repair"],
    experience_years: 6,
    daily_rate_inr: 800,
    confirmed_project_count: 2,
    submitted_project_count: 0,
    phone: "+919820010002",
    show_phone_publicly: true,
    is_demo: true,
    score: 91,
    score_breakdown: {
      trade_skill_score: 85,
      evidence_score: 100,
      location_score: 65,
      confirmed_history_score: 90,
      experience_score: 75,
    },
    reasons: ["Primary trade matches plumber; lists relevant skills (pipe repair)."],
    evidence_project_ids: ["PRJ-2001"],
    relevant_projects: [],
  };

  const html = renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <WorkerMatchCard match={matchPublicPhone} />
      </MemoryRouter>
    </LanguageProvider>
  );

  assert.match(html, /tel:\+919820010002/);
  assert.match(html, /https:\/\/wa\.me\/919820010002/);
});

test("DiscoveryPage renders editorial centerpiece search with integrated location and urgency controls", () => {
  const html = renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <DiscoveryPage />
      </MemoryRouter>
    </LanguageProvider>
  );

  assert.match(html, /Find the right hands for the job\./);
  assert.match(html, /Real skills · Real work · Local trust/);
  assert.match(html, /id="search-locality-filter"/);
  assert.match(html, /id="search-urgency-filter"/);
  assert.match(html, /Find suitable workers/);
  assert.match(html, /Create your Hunar Card/);
});

test("Shared shell and onboarding render cleanly with unified brand identity", () => {
  const html = renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <AppHeader />
        <OnboardPage />
        <PhasePlaceholderPage title="Page not found" phase="404" summary="Missing route." />
        <AppFooter />
      </MemoryRouter>
    </LanguageProvider>
  );

  assert.match(html, /USTAAD/);
  assert.match(html, /Real skills\. Real work\. Local trust\./);
  assert.match(html, /Speak or type intro/);
  assert.match(html, /Review &amp; confirm profile/);
  assert.match(html, /Return to USTAAD discovery/);
});
