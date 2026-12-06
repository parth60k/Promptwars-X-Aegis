const STORAGE_KEY = "ustaad_owned_workers";
const TOKENS_STORAGE_KEY = "ustaad_owner_tokens";

export function recordOwnedWorker(publicId: string): void {
  try {
    const normalized = publicId.trim().toUpperCase();
    const existing = getOwnedWorkerIds();
    if (!existing.includes(normalized)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([normalized, ...existing]));
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function getOwnedWorkerIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function readTokenMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(TOKENS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.trim()) {
        clean[k.trim().toUpperCase()] = v.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveWorkerOwnerToken(publicId: string, token: string): void {
  try {
    const normalized = publicId.trim().toUpperCase();
    recordOwnedWorker(normalized);
    const map = readTokenMap();
    map[normalized] = token;
    localStorage.setItem(TOKENS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function getWorkerOwnerToken(publicId: string): string | null {
  const normalized = publicId.trim().toUpperCase();
  if (!normalized) return null;
  const map = readTokenMap();
  return map[normalized] ?? null;
}

export function clearWorkerOwnerToken(publicId: string): void {
  try {
    const normalized = publicId.trim().toUpperCase();
    const map = readTokenMap();
    delete map[normalized];
    localStorage.setItem(TOKENS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function hasWorkerOwnerToken(publicId: string): boolean {
  return Boolean(getWorkerOwnerToken(publicId));
}
