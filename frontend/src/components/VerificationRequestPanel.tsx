import { useState } from "react";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Link2,
  Loader2,
  Share2,
} from "lucide-react";
import { ApiError, apiClient } from "../lib/api";
import { useLanguage } from "../lib/i18n";
import { clearWorkerOwnerToken } from "../lib/workerSession";
import type { OwnerVerificationSummary } from "../types/api";

interface VerificationRequestPanelProps {
  workerPublicId: string;
  projectPublicId: string;
  projectTitle: string;
  summary: OwnerVerificationSummary | null;
  onLinkGenerated: () => void;
}

export function VerificationRequestPanel({
  workerPublicId,
  projectPublicId,
  projectTitle,
  summary,
  onLinkGenerated,
}: VerificationRequestPanelProps) {
  const { t } = useLanguage();
  const vt = t.verification;

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    setCopied(false);

    try {
      const res = await apiClient.createVerificationLink(
        workerPublicId,
        projectPublicId
      );
      setGeneratedUrl(res.verification_url);
      setExpiresAt(res.expires_at);
      onLinkGenerated();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearWorkerOwnerToken(workerPublicId);
      }
      setError(
        err instanceof ApiError
          ? err.detail
          : "Could not create a confirmation link. Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Copy failed — select and copy the link manually.");
    }
  };

  const handleShare = async () => {
    if (!generatedUrl) return;
    const text = `Please confirm completed work for "${projectTitle}" on USTAAD: ${generatedUrl}`;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Confirm work: ${projectTitle}`,
          text,
          url: generatedUrl,
        });
        return;
      } catch {
        // User cancelled or Web Share unsupported in this context; fall back to WhatsApp
      }
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const hasPreviousState =
    summary?.state === "active" ||
    summary?.state === "expired" ||
    summary?.state === "declined";

  return (
    <div className="mt-4 rounded-xl border border-border bg-subtle/50 p-4">
      {summary?.state === "declined" && !generatedUrl && (
        <p className="mb-2.5 text-xs font-medium text-warning">
          {vt.declinedNotice}
        </p>
      )}
      {summary?.state === "expired" && !generatedUrl && (
        <p className="mb-2.5 text-xs font-medium text-warning">
          {vt.expiredNotice}
        </p>
      )}
      {summary?.state === "active" && !generatedUrl && (
        <p className="mb-2.5 flex items-center gap-1.5 text-xs text-muted">
          <Clock className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
          <span>
            {vt.activeLinkNotice}
            {summary.expires_at
              ? ` (${new Date(summary.expires_at).toLocaleString()})`
              : ""}
          </span>
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2 rounded-lg border border-danger-border bg-danger-surface p-2.5 text-xs text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {generatedUrl ? (
        <div className="space-y-3">
          <div className="text-xs font-semibold text-ink">{vt.linkReadyLabel}</div>

          <div className="rounded-lg border border-border bg-surface px-3 py-2 font-mono text-xs break-all text-ink select-all">
            {generatedUrl}
          </div>

          <p className="text-xs text-muted">
            {vt.expiryNote}
            {expiresAt ? ` Expires ${new Date(expiresAt).toLocaleString()}.` : ""}
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="btn-olive flex-1"
            >
              {copied ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied ? vt.copiedCta : vt.copyCta}
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="btn-secondary flex-1"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {vt.shareCta}
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={isGenerating}
            className="btn-secondary min-h-[42px] w-full text-xs text-muted hover:text-ink"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {vt.replaceCta}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={isGenerating}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-accent-mid/55 bg-surface px-4 text-sm font-semibold text-accent-dark transition-colors hover:border-accent hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-55"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Link2 className="h-4 w-4" aria-hidden="true" />
          )}
          {isGenerating
            ? vt.generatingCta
            : hasPreviousState
            ? vt.replaceCta
            : vt.requestCta}
        </button>
      )}
    </div>
  );
}
