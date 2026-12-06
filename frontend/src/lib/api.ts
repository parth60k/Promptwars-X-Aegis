import type {
  DiscoveryMatchRequest,
  DiscoveryMatchResponse,
  HealthResponse,
  MetadataSuggestionResponse,
  ParsedRequirement,
  ProjectOwnerResponse,
  VerificationContextResponse,
  VerificationDecisionRequest,
  VerificationDecisionResponse,
  VerificationLinkResponse,
  VoiceExtractRequest,
  VoiceExtractResponse,
  WorkerCreateRequest,
  WorkerCreatedResponse,
  WorkerOwnerResponse,
  WorkerPublicResponse,
  WorkerUpdateRequest,
} from "../types/api";
import { getWorkerOwnerToken } from "./workerSession";

const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL || "http://localhost:8000/api"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

export function resolveApiAssetUrl(path: string): string {
  return path.startsWith("http") ? path : `${API_ORIGIN}${path}`;
}

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload?.detail) {
        detail = payload.detail;
      }
    } catch {
      // Fall back to status text if response is not JSON
    }
    throw new ApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

function buildOwnerAuthHeader(publicId: string): Record<string, string> {
  const token = getWorkerOwnerToken(publicId);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const apiClient = {
  getHealth: (): Promise<HealthResponse> => requestJson<HealthResponse>("/health"),

  voiceExtract: (payload: VoiceExtractRequest): Promise<VoiceExtractResponse> =>
    requestJson<VoiceExtractResponse>("/workers/voice-extract", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  voiceExtractMultipart: (params: {
    audioBlob?: Blob | null;
    transcript?: string;
    preferred_language: VoiceExtractRequest["preferred_language"];
  }): Promise<VoiceExtractResponse> => {
    const formData = new FormData();
    if (params.audioBlob && params.audioBlob.size > 0) {
      formData.append("audio", params.audioBlob, "worker-intro.webm");
    }
    if (params.transcript && params.transcript.trim()) {
      formData.append("transcript", params.transcript.trim());
    }
    formData.append("preferred_language", params.preferred_language);

    return requestJson<VoiceExtractResponse>("/workers/voice-extract", {
      method: "POST",
      body: formData,
    });
  },

  createWorker: (payload: WorkerCreateRequest): Promise<WorkerCreatedResponse> =>
    requestJson<WorkerCreatedResponse>("/workers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getWorker: (publicId: string): Promise<WorkerOwnerResponse> =>
    requestJson<WorkerOwnerResponse>(`/workers/${encodeURIComponent(publicId)}`, {
      headers: buildOwnerAuthHeader(publicId),
    }),

  updateWorker: (
    publicId: string,
    payload: WorkerUpdateRequest
  ): Promise<WorkerOwnerResponse> =>
    requestJson<WorkerOwnerResponse>(`/workers/${encodeURIComponent(publicId)}`, {
      method: "PATCH",
      headers: buildOwnerAuthHeader(publicId),
      body: JSON.stringify(payload),
    }),

  getPublicWorker: (publicId: string): Promise<WorkerPublicResponse> =>
    requestJson<WorkerPublicResponse>(`/workers/${encodeURIComponent(publicId)}/public`),

  listWorkerProjects: (publicId: string): Promise<ProjectOwnerResponse[]> =>
    requestJson<ProjectOwnerResponse[]>(
      `/workers/${encodeURIComponent(publicId)}/projects`,
      { headers: buildOwnerAuthHeader(publicId) }
    ),

  createWorkerProject: (
    publicId: string,
    formData: FormData
  ): Promise<ProjectOwnerResponse> =>
    requestJson<ProjectOwnerResponse>(
      `/workers/${encodeURIComponent(publicId)}/projects`,
      {
        method: "POST",
        headers: buildOwnerAuthHeader(publicId),
        body: formData,
      }
    ),

  suggestMetadataFromUpload: (params: {
    image: File;
    worker_context?: string;
    trade_hint?: string;
  }): Promise<MetadataSuggestionResponse> => {
    const formData = new FormData();
    formData.append("image", params.image);
    if (params.worker_context && params.worker_context.trim()) {
      formData.append("worker_context", params.worker_context.trim());
    }
    if (params.trade_hint && params.trade_hint.trim()) {
      formData.append("trade_hint", params.trade_hint.trim());
    }
    return requestJson<MetadataSuggestionResponse>("/projects/suggest-metadata", {
      method: "POST",
      body: formData,
    });
  },

  suggestProjectMetadata: (
    publicId: string,
    projectId: string
  ): Promise<MetadataSuggestionResponse> =>
    requestJson<MetadataSuggestionResponse>(
      `/projects/${encodeURIComponent(projectId)}/suggest-metadata`,
      {
        method: "POST",
        headers: buildOwnerAuthHeader(publicId),
      }
    ),

  createVerificationLink: (
    publicId: string,
    projectId: string
  ): Promise<VerificationLinkResponse> =>
    requestJson<VerificationLinkResponse>(
      `/projects/${encodeURIComponent(projectId)}/verification-link`,
      {
        method: "POST",
        headers: buildOwnerAuthHeader(publicId),
      }
    ),

  getVerificationContext: (token: string): Promise<VerificationContextResponse> =>
    requestJson<VerificationContextResponse>(`/verify/${encodeURIComponent(token)}`),

  submitVerificationDecision: (
    token: string,
    payload: VerificationDecisionRequest
  ): Promise<VerificationDecisionResponse> =>
    requestJson<VerificationDecisionResponse>(
      `/verify/${encodeURIComponent(token)}/confirm`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  parseQuery: (query: string): Promise<ParsedRequirement> =>
    requestJson<ParsedRequirement>("/discovery/parse", {
      method: "POST",
      body: JSON.stringify({ query }),
    }),

  matchWorkers: (payload: DiscoveryMatchRequest): Promise<DiscoveryMatchResponse> =>
    requestJson<DiscoveryMatchResponse>("/discovery/match", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
