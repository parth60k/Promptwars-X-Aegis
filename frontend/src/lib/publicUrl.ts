export function isLocalhostOrigin(origin: string): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

export function resolvePublicAppOrigin(
  envPublicUrl?: string,
  currentWindowOrigin?: string
): string {
  const metaEnv =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)
      : undefined;
  const configured = (envPublicUrl ?? metaEnv ?? "").trim().replace(/\/+$/, "");
  const runtimeOrigin = (
    currentWindowOrigin ??
    (typeof window !== "undefined" ? window.location.origin : "")
  )
    .trim()
    .replace(/\/+$/, "");

  if (configured && !isLocalhostOrigin(configured)) {
    return configured;
  }
  if (runtimeOrigin && !isLocalhostOrigin(runtimeOrigin)) {
    return runtimeOrigin;
  }
  return configured || runtimeOrigin;
}

export function buildPublicProfileUrl(
  publicId: string,
  envPublicUrl?: string,
  currentWindowOrigin?: string
): string {
  const cleanId = publicId.trim().toUpperCase();
  const origin = resolvePublicAppOrigin(envPublicUrl, currentWindowOrigin);
  const path = `/worker/${encodeURIComponent(cleanId)}/public`;
  return origin ? `${origin}${path}` : path;
}

export function formatShortPublicUrl(fullUrl: string): string {
  return fullUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

export function buildWhatsAppContactUrl(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}
