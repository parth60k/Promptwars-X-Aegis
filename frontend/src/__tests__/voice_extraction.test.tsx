import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { WorkerProfileForm } from "../components/WorkerProfileForm";
import { LanguageProvider } from "../lib/i18n";
import { draftToFormValues, getPopulatedDraftFields } from "../pages/OnboardPage";
import type { WorkerProfileDraft } from "../types/api";

test("draftToFormValues and WorkerProfileForm populate extracted fields with AI-suggested provenance", () => {
  const extractedDraft: WorkerProfileDraft = {
    name: "Ramesh",
    primary_trade: "electrician",
    skills: ["wiring", "switchboard repair", "mcb installation"],
    experience_years: 8,
    location: "Nigdi",
    daily_rate_inr: null,
    bio: "Electrician based in Nigdi with 8 years of experience.",
    preferred_language: "hi",
    spoken_languages: ["Hindi", "Marathi"],
  };

  const formValues = draftToFormValues(extractedDraft, "en");
  assert.equal(formValues.name, "Ramesh");
  assert.equal(formValues.primary_trade, "electrician");
  assert.deepEqual(formValues.skills, ["wiring", "switchboard repair", "mcb installation"]);
  assert.equal(formValues.experience_years, "8");
  assert.equal(formValues.location, "Nigdi");
  assert.equal(formValues.daily_rate_inr, "");
  assert.equal(formValues.preferred_language, "hi");

  const populated = getPopulatedDraftFields(extractedDraft);
  assert.deepEqual(populated, [
    "name",
    "primary_trade",
    "skills",
    "experience_years",
    "location",
    "bio",
  ]);

  const html = renderToStaticMarkup(
    <LanguageProvider>
      <WorkerProfileForm
        initialValues={formValues}
        missingFields={[]}
        extractionSource="ai"
        extractedFields={populated}
        submitLabel="Confirm and save profile"
        submittingLabel="Saving profile…"
        isSubmitting={false}
        serverError={null}
        onSubmit={() => {}}
      />
    </LanguageProvider>
  );

  assert.match(html, /value="Ramesh"/);
  assert.match(html, /value="Nigdi"/);
  assert.match(html, /value="8"/);
  assert.match(html, /switchboard repair/);
  assert.match(html, /mcb installation/);
  assert.match(html, /AI-suggested/);
});

test("Fallback extraction distinguishes rule-extracted values and allows manual overrides cleanly", () => {
  const fallbackDraft: WorkerProfileDraft = {
    name: "Ramesh",
    primary_trade: "electrician",
    skills: ["wiring"],
    experience_years: null,
    location: null,
    daily_rate_inr: null,
    bio: null,
    preferred_language: "hi",
    spoken_languages: ["Hindi"],
  };

  const formValues = draftToFormValues(fallbackDraft, "hi");
  const populated = getPopulatedDraftFields(fallbackDraft);
  assert.deepEqual(populated, ["name", "primary_trade", "skills"]);

  // Simulate manual override before saving
  const manuallyOverridden = {
    ...formValues,
    name: "Ramesh Kulkarni",
    location: "Akurdi",
    experience_years: "9",
  };

  const html = renderToStaticMarkup(
    <LanguageProvider>
      <WorkerProfileForm
        initialValues={manuallyOverridden}
        missingFields={["experience_years", "location"]}
        extractionSource="fallback"
        extractedFields={populated}
        submitLabel="Confirm and save profile"
        submittingLabel="Saving profile…"
        isSubmitting={false}
        serverError={null}
        onSubmit={() => {}}
      />
    </LanguageProvider>
  );

  assert.match(html, /Rule-extracted/);
  assert.match(html, /value="Ramesh Kulkarni"/);
  assert.match(html, /value="Akurdi"/);
  assert.match(html, /value="9"/);
  assert.match(html, /Years of experience/);
  assert.match(html, /Locality \/ area/);
});
