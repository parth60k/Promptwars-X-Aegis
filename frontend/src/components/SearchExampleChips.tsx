export interface ExampleSearchOption {
  id: string;
  label: string;
  query: string;
}

export const DISCOVERY_EXAMPLES: ExampleSearchOption[] = [
  {
    id: "scenario-a-plumbing",
    label: "Pipe leak near Akurdi",
    query: "Emergency bathroom concealed pipe leakage near Akurdi",
  },
  {
    id: "scenario-b-electrical",
    label: "Switchboard repair near Nigdi",
    query: "Switchboard sparking and MCB electrical repair near Nigdi",
  },
  {
    id: "scenario-carpentry",
    label: "Door lock jammed in Ravet",
    query: "Main wooden door lock jammed and wardrobe hinge loose in Ravet",
  },
  {
    id: "scenario-c-nomatch",
    label: "AC gas refilling in Nashik",
    query: "Split AC compressor gas refilling needed in Nashik",
  },
];

interface SearchExampleChipsProps {
  heading: string;
  onSelectExample: (query: string) => void;
  disabled?: boolean;
}

export function SearchExampleChips({
  heading,
  onSelectExample,
  disabled = false,
}: SearchExampleChipsProps) {
  return (
    <div className="space-y-2.5">
      <p className="editorial-kicker">{heading}</p>
      <div className="flex flex-wrap gap-2">
        {DISCOVERY_EXAMPLES.map((example) => (
          <button
            key={example.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelectExample(example.query)}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-surface/90 px-3 py-1.5 text-left text-xs font-medium text-ink-soft transition-colors hover:border-accent-mid hover:bg-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-55"
          >
            “{example.label}”
          </button>
        ))}
      </div>
    </div>
  );
}
