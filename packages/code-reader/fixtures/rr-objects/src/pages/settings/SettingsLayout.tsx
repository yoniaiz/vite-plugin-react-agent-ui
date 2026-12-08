import { Link, Outlet } from "react-router";

export function SettingsLayout() {
  return (
    <div>
      <h2>Settings</h2>
      <nav>
        <Link to=".">Profile</Link>
        <Link to="notifications">Notifications</Link>
        <Link to="billing">Billing</Link>
      </nav>
      <Outlet />
    </div>
  );
}
