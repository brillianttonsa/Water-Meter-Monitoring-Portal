import { Link } from "react-router-dom";
import type { Alert } from "../../types/alert.types";
import { formatCurrency, formatDateTime } from "../../utils/formatters";
import { StatusBadge } from "../common/StatusBadge";

/** Displays alert context and provides a direct path to its associated meter. */
export function AlertsList({ alerts }: { alerts: Alert[] }) {
  return (
    <div className="alert-list">
      {alerts.map((alert) => (
        <article
          className="alert-row"
          key={`${alert.meterId}-${alert.alertType}`}
        >
          <StatusBadge status={alert.alertType} />
          <div className="alert-copy">
            <Link to={`/meters/${alert.meterId}`}>{alert.serialNumber}</Link>
            <span>{alert.customerName}</span>
            <p>{alert.explanation}</p>
          </div>
          <div className="alert-meta">
            <strong>{formatCurrency(alert.currentBalance)}</strong>
            <span>{formatDateTime(alert.lastReadingTimestamp)}</span>
          </div>
        </article>
      ))}
    </div>
  );
}
