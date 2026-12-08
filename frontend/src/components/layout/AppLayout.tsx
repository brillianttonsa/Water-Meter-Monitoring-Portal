import {
  Bell,
  Droplets,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  TriangleAlert,
  X,
} from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  getCurrentStaff,
  logoutStaff,
  STAFF_QUERY_KEY,
} from "../../api/auth.api";
import { useAlerts } from "../../hooks/useAlerts";

/** Converts a route pathname into a concise page heading. */
function pageTitle(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  if (pathname === "/meters") return "Meters";
  if (pathname === "/alerts") return "Monitoring alerts";
  return "Meter details";
}

/** Provides responsive application navigation and the shared portal frame. */
export function AppLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const staff = useQuery({
    queryKey: STAFF_QUERY_KEY,
    queryFn: getCurrentStaff,
    retry: false,
  });
  const { data: alerts } = useAlerts();
  const logout = useMutation({
    mutationFn: logoutStaff,
    onSuccess: () => {
      queryClient.clear();
      navigate("/login", { replace: true });
    },
  });

  /** Closes the mobile navigation after a route selection. */
  const closeNavigation = () => setOpen(false);

  return (
    <div className="shell">
      <aside
        className={`sidebar ${open ? "sidebar--open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="brand">
          <span className="brand-mark">
            <Droplets size={21} />
          </span>
          <span>AquaMeter</span>
          <button
            className="icon-button mobile-only"
            aria-label="Close navigation"
            onClick={closeNavigation}
          >
            <X size={20} />
          </button>
        </div>
        <p className="brand-caption">Water intelligence</p>

        <nav>
          <NavLink end to="/" onClick={closeNavigation}>
            <span className="nav-icon">
              <LayoutDashboard size={17} aria-hidden="true" />
            </span>
            Dashboard
          </NavLink>
          <NavLink to="/meters" onClick={closeNavigation}>
            <span className="nav-icon">
              <Gauge size={17} aria-hidden="true" />
            </span>
            Meters
          </NavLink>
          <NavLink to="/alerts" onClick={closeNavigation}>
            <span className="nav-icon">
              <TriangleAlert size={17} aria-hidden="true" />
            </span>
            Alerts {alerts?.length ? <b>{alerts.length}</b> : null}
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <span className="live-dot" />
          System monitoring active
        </div>
      </aside>

      {open ? (
        <button
          className="backdrop"
          aria-label="Close navigation"
          onClick={closeNavigation}
        />
      ) : null}

      <main className="main">
        <header className="topbar">
          <button
            className="icon-button mobile-only"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu size={21} />
          </button>
          <div>
            <p className="eyebrow">AquaMeter portal</p>
            <h1>{pageTitle(location.pathname)}</h1>
          </div>
          <div className="topbar-actions">
            {logout.isError ? (
              <span className="logout-error" role="alert">
                Sign out failed. Try again.
              </span>
            ) : null}
            <span className="staff-identity">{staff.data?.username}</span>
            <button
              className="icon-button logout-button"
              type="button"
              aria-label="Sign out"
              title="Sign out"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              <LogOut size={18} />
            </button>
            <NavLink
              to="/alerts"
              className="notification"
              aria-label="View monitoring alerts"
            >
              <Bell size={20} />
              {alerts?.length ? <span>{alerts.length}</span> : null}
            </NavLink>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
