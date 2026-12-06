import { FileEdit, Sparkles } from "lucide-react";
import { useLanguage } from "../lib/i18n";

interface TranscriptEditorProps {
  transcript: string;
  onChange: (value: string) => void;
  hasAudio: boolean;
  isProcessing: boolean;
  onExtract: () => void;
  onManualEntry: () => void;
}

export function TranscriptEditor({
  transcript,
  onChange,
  hasAudio,
  isProcessing,
  onExtract,
  onManualEntry,
}: TranscriptEditorProps) {
  const { t } = useLanguage();
  const canExtract = !isProcessing && (transcript.trim().length > 0 || hasAudio);

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="worker-transcript"
          className="block text-sm font-semibold text-ink"
        >
          {t.onboarding.transcriptLabel}
        </label>
        <textarea
          id="worker-transcript"
          rows={4}
          value={transcript}
          onChange={(e) => onChange(e.target.value)}
          disabled={isProcessing}
          placeholder={t.onboarding.transcriptPlaceholder}
          className="editorial-input mt-2 py-3 text-base leading-relaxed disabled:opacity-60"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onExtract}
          disabled={!canExtract}
          className="btn-olive flex-1"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {isProcessing ? t.onboarding.extractingCta : t.onboarding.extractCta}
        </button>

        <button
          type="button"
          onClick={onManualEntry}
          disabled={isProcessing}
          className="btn-secondary"
        >
          <FileEdit className="h-4 w-4" aria-hidden="true" />
          {t.onboarding.manualEntryCta}
        </button>
      </div>
    </div>
  );
}
