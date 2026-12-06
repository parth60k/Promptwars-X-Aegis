import { Link } from "react-router-dom";
import { useLanguage } from "../lib/i18n";

export function AppFooter() {
  const { t } = useLanguage();

  return (
    <footer className="no-print mt-14 border-t border-border bg-subtle/40">
      <div className="mx-auto flex max-w-[1140px] flex-col gap-4 px-4 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between md:px-8">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-base font-medium text-ink">USTAAD</span>
            <span aria-hidden="true" className="text-border-strong">
              ·
            </span>
            <span>{t.brandSubtitle}</span>
          </div>
          <p className="mt-1 max-w-xl leading-relaxed text-muted">
            Client-confirmed projects record specific client confirmation links. Worker-submitted
            projects without client confirmation are always labelled separately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-medium text-ink-soft">
          <Link to="/" className="hover:text-accent-dark hover:underline">
            {t.findWorker}
          </Link>
          <Link to="/onboard" className="hover:text-accent-dark hover:underline">
            {t.createWorkerProfile}
          </Link>
        </div>
      </div>
    </footer>
  );
}
