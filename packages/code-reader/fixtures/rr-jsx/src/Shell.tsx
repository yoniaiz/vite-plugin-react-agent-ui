import { Link, Outlet } from "react-router";

export function Shell() {
  return (
    <div>
      <Link to="/admin/audit">Audit log</Link>
      <Outlet />
    </div>
  );
}
