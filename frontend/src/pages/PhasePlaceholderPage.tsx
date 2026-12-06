import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router-dom";

interface PhasePlaceholderProps {
  title: string;
  phase: string;
  summary: string;
}

export function PhasePlaceholderPage({ title, phase, summary }: PhasePlaceholderProps) {
  const params = useParams();

  return (
    <main className="mx-auto max-w-[720px] px-4 py-12 md:px-6">
      <div className="editorial-card p-6 sm:p-8">
        <span className="editorial-kicker text-accent-dark">{phase}</span>
        <h1 className="mt-2 font-serif text-3xl font-medium text-ink">{title}</h1>
        <p className="mt-2 text-base leading-relaxed text-ink-soft">{summary}</p>

        {Object.keys(params).length > 0 && (
          <div className="editorial-panel mt-4 px-4 py-3 text-sm text-muted">
            Route parameter:{" "}
            <span className="font-mono text-ink">
              {Object.entries(params)
                .map(([k, v]) => `${k}=${v ?? ""}`)
                .join(", ")}
            </span>
          </div>
        )}

        <div className="mt-6">
          <Link to="/" className="btn-olive">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return to USTAAD discovery
          </Link>
        </div>
      </div>
    </main>
  );
}
