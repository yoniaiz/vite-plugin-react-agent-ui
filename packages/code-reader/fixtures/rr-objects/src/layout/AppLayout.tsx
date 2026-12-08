import { NavLink, Outlet } from "react-router";
import { useTranslation } from "react-i18next";

export function AppLayout() {
  const { t } = useTranslation();

  return (
    <div>
      <header>
        <h1>Acme Console</h1>
        <nav aria-label="Main">
          <NavLink to="/">Home</NavLink>
          <NavLink to="/settings">Settings</NavLink>
          <NavLink to="/settings/notifications">{t("nav.notifications")}</NavLink>
          <NavLink to="/reports">Reports</NavLink>
        </nav>
      </header>
      <Outlet />
    </div>
  );
}
