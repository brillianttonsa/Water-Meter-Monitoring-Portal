import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";

/** Renders a centered loading indicator for an asynchronous content region. */
export function LoadingState({ label = "Loading data…" }: { label?: string }) {
  return (
    <div className="state">
      <LoaderCircle className="spin" size={26} />
      <p>{label}</p>
    </div>
  );
}
/** Renders a no-data explanation without making a missing collection look like an error. */
export function EmptyState({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <div className="state">
      <Inbox size={28} />
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}
/** Renders a retryable query error and lets its parent control the recovery action. */
export function ErrorState({
  detail,
  onRetry,
}: {
  detail: string;
  onRetry: () => void;
}) {
  return (
    <div className="state state--error">
      <AlertCircle size={28} />
      <h3>Unable to load data</h3>
      <p>{detail}</p>
      <button className="button button--secondary" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
