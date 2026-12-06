interface MatchReasonListProps {
  heading: string;
  reasons: string[];
}

export function MatchReasonList({ heading, reasons }: MatchReasonListProps) {
  if (!reasons || reasons.length === 0) {
    return null;
  }

  return (
    <div className="rounded-r-xl border-l-2 border-accent-mid bg-subtle/60 px-4 py-3">
      <p className="editorial-kicker text-ink-soft">{heading}</p>
      <ul className="mt-2 space-y-1.5">
        {reasons.map((reason, idx) => (
          <li
            key={`${idx}-${reason}`}
            className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-soft"
          >
            <span
              aria-hidden="true"
              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-mid"
            />
            <span>{reason}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
