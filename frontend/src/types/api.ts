export type SupportedLanguage = "en" | "hi" | "mr";

export type ProjectStatus = "SUBMITTED" | "CLIENT_CONFIRMED" | "DECLINED";

export interface HealthResponse {
  status: string;
  service: string;
  database: string;
  seeded_demo_workers: number;
  demo_notice: string;
}

export interface WorkerProfileDraft {
  name: string | null;
  primary_trade: string | null;
  skills: string[];
  experience_years: number | null;
  location: string | null;
  daily_rate_inr: number | null;
  bio: string | null;
  preferred_language: SupportedLanguage;
  spoken_languages?: string[];
}

export interface VoiceExtractRequest {
  transcript: string;
  preferred_language: SupportedLanguage;
}

export interface VoiceExtractResponse {
  draft: WorkerProfileDraft;
  missing_fields: string[];
  needs_review: boolean;
  fallback_used: boolean;
  transcript?: string | null;
  notice?: string | null;
}

export interface WorkerCreateRequest {
  name: string;
  phone?: string | null;
  show_phone_publicly: boolean;
  primary_trade: string;
  skills: string[];
  experience_years?: number | null;
  location: string;
  daily_rate_inr?: number | null;
  bio?: string | null;
  preferred_language: SupportedLanguage;
}

export type WorkerUpdateRequest = Partial<WorkerCreateRequest>;

export interface ProjectPublicResponse {
  public_project_id: string;
  title: string;
  trade_tag: string;
  skills: string[];
  description: string;
  image_paths: string[];
  before_image_path: string | null;
  after_image_path: string | null;
  status: ProjectStatus;
  ai_assisted: boolean;
  is_demo: boolean;
  submitted_at: string;
  confirmed_at: string | null;
}

export interface OwnerVerificationSummary {
  state: "none" | "active" | "expired" | "declined" | "confirmed";
  expires_at: string | null;
  last_event_at: string | null;
}

export interface ProjectOwnerResponse extends ProjectPublicResponse {
  id: string | null;
  worker_context?: string | null;
  client_name: string | null;
  verification_summary: OwnerVerificationSummary | null;
}

export interface WorkerOwnerResponse {
  id: string | null;
  public_id: string;
  name: string;
  phone: string | null;
  show_phone_publicly: boolean;
  primary_trade: string;
  skills: string[];
  experience_years: number | null;
  location: string;
  daily_rate_inr: number | null;
  bio: string | null;
  preferred_language: SupportedLanguage;
  is_demo: boolean;
  has_owner_access: boolean;
  created_at: string;
  updated_at: string;
  confirmed_project_count: number;
  submitted_project_count: number;
  projects: ProjectOwnerResponse[];
}

export interface WorkerCreatedResponse extends WorkerOwnerResponse {
  owner_access_token: string;
}

export interface WorkerPublicResponse {
  public_id: string;
  name: string;
  phone: string | null;
  show_phone_publicly: boolean;
  primary_trade: string;
  skills: string[];
  experience_years: number | null;
  location: string;
  daily_rate_inr: number | null;
  bio: string | null;
  preferred_language: SupportedLanguage;
  is_demo: boolean;
  confirmed_project_count: number;
  submitted_project_count: number;
  projects: ProjectPublicResponse[];
}

export interface MetadataSuggestionResponse {
  title: string;
  trade_tag: string;
  skills: string[];
  description: string;
  needs_worker_review: boolean;
  fallback_used: boolean;
  notice?: string | null;
}

export interface VerificationLinkResponse {
  verification_url: string;
  expires_at: string;
}

export interface VerificationContextResponse {
  project_id: string;
  public_project_id: string;
  worker_name: string;
  worker_public_id: string;
  title: string;
  trade_tag: string;
  description: string;
  worker_context?: string | null;
  image_paths: string[];
  status: ProjectStatus;
  expires_at: string;
  confirmed_at: string | null;
  is_expired: boolean;
  is_used: boolean;
  can_confirm: boolean;
  state_reason: "ready" | "expired" | "already_used" | "already_confirmed" | null;
  is_demo: boolean;
}

export interface VerificationDecisionRequest {
  decision: "confirm" | "decline";
  client_name?: string | null;
}

export interface VerificationDecisionResponse {
  project_id: string;
  status: ProjectStatus;
  decision_recorded: "CLIENT_CONFIRMED" | "CLIENT_DECLINED";
  confirmed_at: string | null;
}

export interface DiscoveryQueryRequest {
  query: string;
}

export type UrgencyLevel = "normal" | "urgent" | "emergency";

export interface ParsedRequirement {
  original_query: string;
  trade: string | null;
  required_skills: string[];
  problem_category: string | null;
  problem_summary: string | null;
  location: string | null;
  urgency: UrgencyLevel | null;
  budget_min_inr: number | null;
  budget_inr: number | null;
  missing_fields: string[];
  fallback_used: boolean;
  notice?: string | null;
}

export interface DiscoveryMatchRequest {
  original_query?: string | null;
  trade?: string | null;
  required_skills?: string[];
  problem_category?: string | null;
  problem_summary?: string | null;
  location?: string | null;
  urgency?: UrgencyLevel | null;
  budget_min_inr?: number | null;
  budget_inr?: number | null;
  query?: string | null;
}

export interface ScoreBreakdown {
  trade_skill_score: number;
  evidence_score: number;
  location_score: number;
  confirmed_history_score: number;
  experience_score: number;
}

export interface MatchedProjectEvidence {
  public_project_id: string;
  title: string;
  trade_tag: string;
  status: "SUBMITTED" | "CLIENT_CONFIRMED";
  image_path: string | null;
  matched_terms: string[];
}

export interface WorkerMatchItem {
  worker_public_id: string;
  name: string;
  primary_trade: string;
  location: string;
  skills: string[];
  matched_skills: string[];
  experience_years: number | null;
  daily_rate_inr: number | null;
  confirmed_project_count: number;
  submitted_project_count: number;
  phone: string | null;
  show_phone_publicly: boolean;
  is_demo: boolean;
  score: number;
  score_breakdown: ScoreBreakdown;
  reasons: string[];
  evidence_project_ids: string[];
  relevant_projects: MatchedProjectEvidence[];
}

export interface DiscoveryMatchResponse {
  parsed_requirement: ParsedRequirement;
  matches: WorkerMatchItem[];
  no_match: boolean;
  location_considered: boolean;
  demo_data_included: boolean;
  empty_reason?: string | null;
}
