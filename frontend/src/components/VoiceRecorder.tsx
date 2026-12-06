import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2, X } from "lucide-react";
import { useLanguage } from "../lib/i18n";
import type { SupportedLanguage } from "../types/api";

export type RecorderState =
  | "idle"
  | "requesting_permission"
  | "recording"
  | "permission_denied"
  | "unsupported";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface VoiceRecorderProps {
  language: SupportedLanguage;
  audioBlob: Blob | null;
  onAudioCaptured: (blob: Blob | null) => void;
  onTranscriptUpdate: (appendText: string) => void;
  disabled?: boolean;
}

const SPEECH_LOCALE: Record<SupportedLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  mr: "mr-IN",
};

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function VoiceRecorder({
  language,
  audioBlob,
  onAudioCaptured,
  onTranscriptUpdate,
  disabled = false,
}: VoiceRecorderProps) {
  const { t } = useLanguage();
  const [recorderState, setRecorderState] = useState<RecorderState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);

  const supportsMedia =
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== "undefined";

  const cleanupResources = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    if (!supportsMedia && !getSpeechRecognitionCtor()) {
      setRecorderState("unsupported");
    }
    return () => {
      cleanupResources();
    };
  }, [supportsMedia]);

  const startRecording = async () => {
    if (disabled || recorderState === "recording") return;

    if (!supportsMedia && !getSpeechRecognitionCtor()) {
      setRecorderState("unsupported");
      return;
    }

    cancelledRef.current = false;
    chunksRef.current = [];
    setElapsedSeconds(0);
    setRecorderState("requesting_permission");

    try {
      if (supportsMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const mimeOptions = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
        const supportedMime = mimeOptions.find((m) =>
          MediaRecorder.isTypeSupported(m)
        );
        const recorder = supportedMime
          ? new MediaRecorder(stream, { mimeType: supportedMime })
          : new MediaRecorder(stream);

        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          if (!cancelledRef.current && chunksRef.current.length > 0) {
            const blob = new Blob(chunksRef.current, {
              type: recorder.mimeType || "audio/webm",
            });
            onAudioCaptured(blob);
          }
          chunksRef.current = [];
          cleanupResources();
          setRecorderState("idle");
        };

        mediaRecorderRef.current = recorder;
        recorder.start(250);
      }

      const SpeechCtor = getSpeechRecognitionCtor();
      if (SpeechCtor) {
        const recognition = new SpeechCtor();
        recognition.lang = SPEECH_LOCALE[language];
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let finalized = "";
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            if (result.isFinal && result[0]?.transcript) {
              finalized += `${result[0].transcript.trim()} `;
            }
          }
          if (finalized.trim()) {
            onTranscriptUpdate(finalized.trim());
          }
        };
        recognition.onerror = () => {
          // Speech recognition is an optional helper; keep MediaRecorder active
        };
        try {
          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          recognitionRef.current = null;
        }
      }

      setRecorderState("recording");
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      cleanupResources();
      setRecorderState("permission_denied");
    }
  };

  const stopRecording = () => {
    cancelledRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      cleanupResources();
      setRecorderState("idle");
    }
  };

  const cancelRecording = () => {
    cancelledRef.current = true;
    chunksRef.current = [];
    onAudioCaptured(null);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      cleanupResources();
      setRecorderState("idle");
    }
  };

  return (
    <div className="editorial-panel p-5 sm:p-6">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        {recorderState === "recording" ? (
          <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
            <button
              type="button"
              onClick={stopRecording}
              className="btn-olive h-16 min-w-[72px] rounded-2xl px-5"
              aria-label={t.onboarding.micStop}
            >
              <Square className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>{t.onboarding.micStop}</span>
            </button>

            <button
              type="button"
              onClick={cancelRecording}
              className="btn-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{t.onboarding.micCancel}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void startRecording()}
            disabled={
              disabled ||
              recorderState === "requesting_permission" ||
              recorderState === "unsupported"
            }
            className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent text-[#FEFDF9] shadow-card transition-colors hover:bg-accent-dark disabled:cursor-not-allowed disabled:opacity-50"
            aria-label={t.onboarding.micPrompt}
          >
            <Mic className="h-7 w-7" aria-hidden="true" />
          </button>
        )}

        <div className="flex-1">
          {recorderState === "idle" && (
            <div>
              <p className="font-serif text-lg font-medium text-ink">
                {t.onboarding.micPrompt}
              </p>
              <p className="mt-1 text-sm text-muted">
                {language === "en"
                  ? "State your name, trade, locality, skills, and years of experience."
                  : language === "hi"
                  ? "अपना नाम, काम, इलाका, कौशल और अनुभव के साल बताएं।"
                  : "तुमचे नाव, काम, परिसर, कौशल्ये आणि अनुभवाची वर्षे सांगा."}
              </p>
            </div>
          )}

          {recorderState === "requesting_permission" && (
            <p className="text-sm font-medium text-ink">{t.onboarding.micRequesting}</p>
          )}

          {recorderState === "recording" && (
            <div
              className="flex items-center justify-center gap-2.5 sm:justify-start"
              role="status"
              aria-live="polite"
            >
              <span
                className="h-3 w-3 animate-pulse rounded-full bg-danger"
                aria-hidden="true"
              />
              <span className="text-base font-semibold text-ink">
                {t.onboarding.micRecording}
              </span>
              <span className="rounded-md border border-border bg-surface px-2.5 py-0.5 font-mono text-sm font-semibold text-ink">
                {formatSeconds(elapsedSeconds)}
              </span>
            </div>
          )}

          {recorderState === "permission_denied" && (
            <p className="text-sm font-medium text-warning" role="alert">
              {t.onboarding.micDenied}
            </p>
          )}

          {recorderState === "unsupported" && (
            <p className="text-sm font-medium text-muted" role="status">
              {t.onboarding.micUnsupported}
            </p>
          )}
        </div>
      </div>

      {audioBlob && recorderState !== "recording" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm">
          <span className="font-medium text-ink">{t.onboarding.audioRecorded}</span>
          <button
            type="button"
            onClick={() => onAudioCaptured(null)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-danger hover:bg-danger-surface"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t.onboarding.clearAudio}
          </button>
        </div>
      )}
    </div>
  );
}
