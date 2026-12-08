import { ArrowLeft, Calendar, Gauge, MapPin, Phone, Radio } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatusBadge } from "../components/common/StatusBadge";
import { ErrorState, LoadingState } from "../components/common/States";
import { TopupForm } from "../components/meters/TopupForm";
import { useConsumption } from "../hooks/useConsumption";
import { useMeterDetails } from "../hooks/useMeterDetails";
import {
  formatCurrency,
  formatDateTime,
  formatLitres,
  toApiDate,
} from "../utils/formatters";

/** Stable initial detail-chart start date used when this client bundle loads. */
const initialFrom = toApiDate(new Date(Date.now() - 6 * 86400000));
/** Stable initial detail-chart end date used when this client bundle loads. */
const initialTo = toApiDate(new Date());

/** Renders the complete customer, finance, consumption, and payment view for a meter. */
export function MeterDetailsPage() {
  const { id = "" } = useParams();
  const meter = useMeterDetails(id);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const consumption = useConsumption(id, from, to);
  /** Formats consumption chart dates while keeping API query date values unchanged. */
  const chartDate = (value: ReactNode) =>
    new Intl.DateTimeFormat("en-TZ", { month: "short", day: "numeric" }).format(
      new Date(String(value)),
    );
  if (meter.isLoading) return <LoadingState label="Loading meter details…" />;
  if (meter.isError || !meter.data)
    return (
      <ErrorState
        detail="This meter could not be retrieved. It may no longer exist."
        onRetry={meter.refetch}
      />
    );
  const detail = meter.data;
  return (
    <div className="page-stack">
      <Link className="back-link" to="/meters">
        <ArrowLeft size={17} />
        Back to meters
      </Link>
      <section className="detail-hero">
        <div>
          <p className="eyebrow">Meter profile</p>
          <h2>{detail.meter.serialNumber}</h2>
          <p>
            {detail.customer.firstName} {detail.customer.lastName} ·{" "}
            <StatusBadge status={detail.monitoringStatus} />
          </p>
        </div>
        <div className="balance-hero">
          <span>Current balance</span>
          <strong>{formatCurrency(detail.currentBalance)}</strong>
        </div>
      </section>
      <section className="detail-grid">
        <article className="card info-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Installation</p>
              <h2>Meter information</h2>
            </div>
            <Gauge size={22} />
          </div>
          <dl>
            <div>
              <dt>
                <MapPin size={16} />
                Location
              </dt>
              <dd>{detail.meter.location ?? "Not recorded"}</dd>
            </div>
            <div>
              <dt>
                <Calendar size={16} />
                Installed
              </dt>
              <dd>{formatDateTime(detail.meter.installedAt)}</dd>
            </div>
            <div>
              <dt>
                <Radio size={16} />
                Operational status
              </dt>
              <dd>{detail.meter.status}</dd>
            </div>
            <div>
              <dt>
                <Phone size={16} />
                Customer phone
              </dt>
              <dd>{detail.customer.phoneNumber ?? "Not recorded"}</dd>
            </div>
          </dl>
        </article>
        <article className="card info-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Usage & finance</p>
              <h2>Account totals</h2>
            </div>
          </div>
          <dl>
            <div>
              <dt>Total top-ups</dt>
              <dd>{formatCurrency(detail.totalTopups)}</dd>
            </div>
            <div>
              <dt>Total consumption</dt>
              <dd>{formatLitres(detail.totalConsumption)}</dd>
            </div>
            <div>
              <dt>Current reading</dt>
              <dd>{formatLitres(detail.currentCumulativeReading)}</dd>
            </div>
            <div>
              <dt>Last reading</dt>
              <dd>{formatDateTime(detail.lastReadingTimestamp)}</dd>
            </div>
          </dl>
        </article>
        <TopupForm meterId={id} />
      </section>
      <section className="card chart-card">
        <div className="section-heading chart-head">
          <div>
            <p className="eyebrow">Consumption</p>
            <h2>Daily water usage</h2>
          </div>
          <div className="date-range">
            <label>
              From
              <input
                type="date"
                max={to}
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                min={from}
                max={initialTo}
                value={to}
                onChange={(event) => setTo(event.target.value)}
              />
            </label>
          </div>
        </div>
        {consumption.isLoading ? (
          <LoadingState label="Loading consumption…" />
        ) : consumption.isError ? (
          <ErrorState
            detail="Consumption data is unavailable for this range."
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
                  <linearGradient id="detail-water" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#12a7b8" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#12a7b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e8eef3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={chartDate}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis tickLine={false} axisLine={false} unit=" L" width={52} />
                <Tooltip
                  labelFormatter={chartDate}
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
                  fill="url(#detail-water)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
