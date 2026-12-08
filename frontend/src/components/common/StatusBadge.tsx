import { AlertTriangle, CheckCircle2, Droplets, WifiOff } from "lucide-react";
import type { MonitoringStatus } from "../../types/meter.types";

/** Maps a monitoring state to its readable product label. */
function labelForStatus(status: MonitoringStatus): string {
  return {
    ok: "Normal",
    low_balance: "Low balance",
    offline: "Offline",
    leak: "Leak detected",
  }[status];
}
/** Shows a compact, accessible visual representation of a backend monitoring status. */
export function StatusBadge({ status }: { status: MonitoringStatus }) {
  const Icon =
    status === "ok"
      ? CheckCircle2
      : status === "leak"
        ? Droplets
        : status === "offline"
          ? WifiOff
          : AlertTriangle;
  return (
    <span className={`status status--${status}`}>
      <Icon size={14} aria-hidden="true" />
      {labelForStatus(status)}
    </span>
  );
}
