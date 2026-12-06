import type { ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, ShieldAlert } from "lucide-react";

type BannerTone = "info" | "warning" | "danger" | "confirmed";

const BANNER_STYLES: Record<BannerTone, string> = {
  info: "border-border bg-subtle/75 text-ink-soft",
  warning: "border-warning-border bg-warning-surface text-warning",
  danger: "border-danger-border bg-danger-surface text-danger",
  confirmed: "border-confirmed-border bg-confirmed-surface text-confirmed",
};

interface EditorialBannerProps {
  tone?: BannerTone;
  children: ReactNode;
  className?: string;
  role?: "status" | "alert";
}

export function EditorialBanner({
  tone = "info",
  children,
  className = "",
  role,
}: EditorialBannerProps) {
  const Icon =
    tone === "danger"
      ? AlertCircle
      : tone === "warning"
      ? ShieldAlert
      : tone === "confirmed"
      ? CheckCircle2
      : Info;

  return (
    <div
      role={role}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm leading-relaxed ${BANNER_STYLES[tone]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

interface StepIndicatorProps {
  steps: string[];
  currentStep: number;
}

export function StepIndicator({ steps, currentStep }: StepIndicatorProps) {
  return (
    <ol
      aria-label="Progress"
      className="flex flex-wrap items-center gap-3 border-b border-border pb-4"
    >
      {steps.map((label, idx) => {
        const stepNumber = idx + 1;
        const isCurrent = stepNumber === currentStep;
        const isCompleted = stepNumber < currentStep;
        return (
          <li key={label} className="flex items-center gap-2.5">
            <span
              className={`inline-flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                isCurrent
                  ? "border-accent bg-accent text-[#FEFDF9]"
                  : isCompleted
                  ? "border-accent-mid bg-accent-soft text-accent-dark"
                  : "border-border-strong bg-surface text-muted"
              }`}
            >
              {stepNumber}
            </span>
            <span
              className={`text-sm ${
                isCurrent ? "font-semibold text-ink" : "font-medium text-muted"
              }`}
            >
              {label}
            </span>
            {idx < steps.length - 1 && (
              <span aria-hidden="true" className="mx-1 hidden h-px w-6 bg-border-strong sm:inline-block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

interface MetaStatProps {
  label: string;
  value: string | number;
  hint?: string;
}

export function MetaStat({ label, value, hint }: MetaStatProps) {
  return (
    <div className="border-border py-2 sm:py-0">
      <div className="editorial-kicker">{label}</div>
      <div className="mt-1 font-serif text-2xl font-medium text-ink sm:text-[1.75rem]">
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}
