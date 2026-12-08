import type { LucideIcon } from "lucide-react";
/** Displays a dashboard count with a single, recognizable operational category. */
export function SummaryCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <article className="summary-card">
      <span className={`summary-icon summary-icon--${tone}`}>
        <Icon size={20} />
      </span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <small>From loaded meter records</small>
      </div>
    </article>
  );
}
