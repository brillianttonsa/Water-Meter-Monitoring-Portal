import { ArrowRight, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import type { MeterListItem } from "../../types/meter.types";
import { formatCurrency, formatDateTime } from "../../utils/formatters";
import { StatusBadge } from "../common/StatusBadge";
/** Renders accessible meter rows returned by the meters list endpoint. */
export function MetersTable({
  meters,
  refreshing,
  onRefresh,
}: {
  meters: MeterListItem[];
  refreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="table-wrap">
      <div className="table-toolbar">
        <span>
          {meters.length} meter{meters.length === 1 ? "" : "s"} shown
        </span>
        <button
          className="button button--secondary"
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RefreshCw size={16} className={refreshing ? "spin" : ""} />
          Refresh
        </button>
      </div>
      <table>
        <thead>
          <tr>
            <th>Meter</th>
            <th>Customer</th>
            <th>Last reading</th>
            <th>Current balance</th>
            <th>Status</th>
            <th>
              <span className="sr-only">Open meter</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {meters.map((meter) => (
            <tr key={meter.meterId}>
              <td>
                <Link className="serial" to={`/meters/${meter.meterId}`}>
                  {meter.serialNumber}
                </Link>
              </td>
              <td>{meter.customerName}</td>
              <td>{formatDateTime(meter.lastReadingTimestamp)}</td>
              <td className="money">{formatCurrency(meter.currentBalance)}</td>
              <td>
                <StatusBadge status={meter.monitoringStatus} />
              </td>
              <td>
                <Link
                  className="row-action"
                  to={`/meters/${meter.meterId}`}
                  aria-label={`Open ${meter.serialNumber}`}
                >
                  <ArrowRight size={18} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
