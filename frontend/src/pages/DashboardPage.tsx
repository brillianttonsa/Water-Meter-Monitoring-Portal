import { Activity, Droplets, Radio, WalletCards } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useConsumption } from "../hooks/useConsumption";
import { useAlerts } from "../hooks/useAlerts";
import { useMeters } from "../hooks/useMeters";
import { toApiDate } from "../utils/formatters";
import { AlertsList } from "../components/alerts/AlertsList";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/common/States";
import { SummaryCard } from "../components/dashboard/SummaryCard";

/** Stable initial seven-day chart start date used during the current browser bundle lifetime. */
const defaultFrom = toApiDate(new Date(Date.now() - 6 * 86400000));
/** Stable initial chart end date used during the current browser bundle lifetime. */
const defaultTo = toApiDate(new Date());

/** Renders the operational overview with only backend-sourced meter and alert data. */
export function DashboardPage() {
  const meters = useMeters({ page: 1, limit: 100 });
  const alerts = useAlerts();
  const selectedMeter = meters.data?.data[0];
  const consumption = useConsumption(
    selectedMeter?.meterId ?? "",
    defaultFrom,
    defaultTo,
  );
  const data = meters.data?.data ?? [];
  const counts = {
    total: meters.data?.pagination.total ?? 0,
    active: data.filter((meter) => meter.monitoringStatus === "ok").length,
    offline: data.filter((meter) => meter.monitoringStatus === "offline")
      .length,
    leak: data.filter((meter) => meter.monitoringStatus === "leak").length,
    low: data.filter((meter) => meter.monitoringStatus === "low_balance")
      .length,
  };
  /** Formats dates in chart ticks without altering the actual backend series values. */
  const tickDate = (value: ReactNode) =>
    new Intl.DateTimeFormat("en-TZ", { month: "short", day: "numeric" }).format(
      new Date(String(value)),
    );
  if (meters.isLoading) return <LoadingState label="Loading dashboard…" />;
  if (meters.isError)
    return (
      <ErrorState
        detail="Meters could not be retrieved."
        onRetry={meters.refetch}
      />
    );
  return (
    <div className="page-stack">
      <section className="dashboard-intro">
        <div>
          <p className="eyebrow">Operations overview</p>
          <h2>Water systems at a glance</h2>
          <p>
            Live indicators based on the current meter list and monitoring
            rules.
          </p>
        </div>
        <Link className="button button--primary" to="/meters">
          View all meters
        </Link>
      </section>
      <section className="summary-grid">
        <SummaryCard
          label="Total meters"
          value={counts.total}
          icon={Activity}
          tone="blue"
        />
        <SummaryCard
          label="Normal"
          value={counts.active}
          icon={Radio}
          tone="green"
        />
        <SummaryCard
          label="Offline"
          value={counts.offline}
          icon={Radio}
          tone="gray"
        />
        <SummaryCard
          label="Leaks"
          value={counts.leak}
          icon={Droplets}
          tone="red"
        />
        <SummaryCard
          label="Low balance"
          value={counts.low}
          icon={WalletCards}
          tone="amber"
        />
      </section>
      <section className="dashboard-grid">
        <article className="card chart-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Consumption overview</p>
              <h2>Daily water use</h2>
            </div>
            <span className="data-note">
              {selectedMeter
                ? selectedMeter.serialNumber
                : "No meter available"}{" "}
              · last 7 days
            </span>
          </div>
          {consumption.isLoading ? (
            <LoadingState label="Loading daily consumption…" />
          ) : consumption.isError ? (
            <ErrorState
              detail="Daily consumption is unavailable."
              onRetry={consumption.refetch}
            />
          ) : (
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={consumption.data?.map((point) => ({
                    ...point,
                    consumedLitres: Number(point.consumedLitres),
                  }))}
                >
                  <defs>
                    <linearGradient id="water" x1="0" x2="0" y1="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="#12a7b8"
                        stopOpacity={0.25}
                      />
                      <stop offset="95%" stopColor="#12a7b8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#e8eef3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={tickDate}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    unit=" L"
                    width={52}
                  />
                  <Tooltip
                    labelFormatter={tickDate}
                    formatter={(value) => [
                      `${Number(value).toLocaleString()} L`,
                      "Consumption",
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="consumedLitres"
                    stroke="#0b7890"
                    strokeWidth={2.5}
                    fill="url(#water)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
        <article className="card recent-alerts">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Attention needed</p>
              <h2>Recent alerts</h2>
            </div>
            <Link to="/alerts">See all</Link>
          </div>
          {alerts.isLoading ? (
            <LoadingState />
          ) : alerts.isError ? (
            <ErrorState
              detail="Alerts could not be retrieved."
              onRetry={alerts.refetch}
            />
          ) : alerts.data?.length ? (
            <AlertsList alerts={alerts.data.slice(0, 4)} />
          ) : (
            <EmptyState
              title="Everything looks good"
              detail="There are no active monitoring alerts."
            />
          )}
        </article>
      </section>
    </div>
  );
}
