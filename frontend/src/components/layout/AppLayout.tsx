import {
  Bell,
  Droplets,
  Gauge,
  LayoutDashboard,
  Menu,
  TriangleAlert,
  X,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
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
  const { data: alerts } = useAlerts();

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
          <NavLink
            to="/alerts"
            className="notification"
            aria-label="View monitoring alerts"
          >
            <Bell size={20} />
            {alerts?.length ? <span>{alerts.length}</span> : null}
          </NavLink>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
