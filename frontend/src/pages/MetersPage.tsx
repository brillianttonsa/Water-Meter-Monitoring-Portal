import { Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/common/States";
import { MetersTable } from "../components/meters/MetersTable";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { useMeters } from "../hooks/useMeters";
import type { MonitoringStatus } from "../types/meter.types";

/** Defines selectable meter status options without inventing values outside the API DTO. */
const statuses: Array<{ value: MonitoringStatus | ""; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "ok", label: "Normal" },
  { value: "low_balance", label: "Low balance" },
  { value: "offline", label: "Offline" },
  { value: "leak", label: "Leak detected" },
];
/** Delivers server-filtered, paginated meter management controls and data. */
export function MetersPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<MonitoringStatus | "">("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);
  const meterQuery = useMeters({
    page,
    limit: 10,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(status ? { status } : {}),
  });
  const totalPages = meterQuery.data
    ? Math.max(
        1,
        Math.ceil(
          meterQuery.data.pagination.total / meterQuery.data.pagination.limit,
        ),
      )
    : 1;
  /** Updates search input and returns pagination to page one for the new server filter. */
  const changeSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  /** Updates monitoring filter and returns pagination to page one. */
  const changeStatus = (value: MonitoringStatus | "") => {
    setStatus(value);
    setPage(1);
  };
  return (
    <div className="page-stack">
      <section className="page-header">
        <div>
          <p className="eyebrow">Meter management</p>
          <h2>All water meters</h2>
          <p>Search records and review backend-calculated monitoring status.</p>
        </div>
      </section>
      <section className="card">
        <div className="filters">
          <label className="search-field">
            <Search size={18} />
            <span className="sr-only">Search meters</span>
            <input
              value={search}
              onChange={(event) => changeSearch(event.target.value)}
              placeholder="Search serial number or customer"
            />
          </label>
          <label className="select-field">
            <SlidersHorizontal size={17} />
            <span className="sr-only">Monitoring status</span>
            <select
              value={status}
              onChange={(event) =>
                changeStatus(event.target.value as MonitoringStatus | "")
              }
            >
              {statuses.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {meterQuery.isLoading ? (
          <LoadingState label="Loading meters…" />
        ) : meterQuery.isError ? (
          <ErrorState
            detail="Meter records could not be retrieved."
            onRetry={meterQuery.refetch}
          />
        ) : meterQuery.data?.data.length ? (
          <>
            <MetersTable
              meters={meterQuery.data.data}
              refreshing={meterQuery.isFetching}
              onRefresh={meterQuery.refetch}
            />
            <div className="pagination">
              <p>
                Page {page} of {totalPages} · {meterQuery.data.pagination.total}{" "}
                total
              </p>
              <div>
                <button
                  className="button button--secondary"
                  disabled={page === 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>
                <button
                  className="button button--secondary"
                  disabled={page === totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <EmptyState
            title="No meters found"
            detail="Try a different serial number, customer name, or status filter."
          />
        )}
      </section>
    </div>
  );
}
