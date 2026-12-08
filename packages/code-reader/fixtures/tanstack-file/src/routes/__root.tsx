import { createRootRoute, Link, Outlet } from "@tanstack/react-router";

function RootLayout() {
  return (
    <div>
      <Link to="/about">About</Link>
      <Link to="/profile">Profile</Link>
      <Outlet />
    </div>
  );
}

export const Route = createRootRoute({ component: RootLayout });
