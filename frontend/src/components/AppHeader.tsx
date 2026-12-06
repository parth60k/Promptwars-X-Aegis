import { Link, NavLink } from "react-router-dom";
import { useLanguage } from "../lib/i18n";
import type { SupportedLanguage } from "../types/api";

const LANGUAGE_OPTIONS: { code: SupportedLanguage; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिं" },
  { code: "mr", label: "मर" },
];

export function AppHeader() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-border bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:px-8">
        <Link
          to="/"
          className="group flex min-h-[44px] items-center gap-3.5 rounded-lg px-1"
        >
          <span className="font-serif text-[1.65rem] font-medium tracking-tight text-ink transition-colors group-hover:text-accent-dark">
            USTAAD
          </span>
          <span
            aria-hidden="true"
            className="hidden h-5 w-px bg-border-strong sm:inline-block"
          />
          <span className="hidden text-xs font-medium tracking-wide text-muted sm:inline-block">
            {t.brandSubtitle}
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-2 sm:gap-3" aria-label="Primary">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `inline-flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-subtle text-ink font-semibold"
                  : "text-muted hover:bg-subtle/70 hover:text-ink"
              }`
            }
          >
            {t.findWorker}
          </NavLink>

          <NavLink
            to="/onboard"
            className={({ isActive }) =>
              `inline-flex min-h-[44px] items-center rounded-lg border px-4 text-sm font-semibold transition-colors ${
                isActive
                  ? "border-accent bg-accent text-[#FEFDF9]"
                  : "border-accent-mid/55 bg-surface text-accent-dark hover:border-accent hover:bg-accent-soft"
              }`
            }
          >
            {t.createWorkerProfile}
          </NavLink>

          <div
            className="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-surface p-1"
            role="group"
            aria-label="Interface language"
          >
            {LANGUAGE_OPTIONS.map((option) => (
              <button
                key={option.code}
                type="button"
                onClick={() => setLanguage(option.code)}
                className={`min-h-[34px] rounded-md px-2.5 text-xs font-semibold tracking-wide transition-colors ${
                  language === option.code
                    ? "bg-subtle text-ink"
                    : "text-muted hover:text-ink"
                }`}
                aria-pressed={language === option.code}
              >
                {option.label}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
