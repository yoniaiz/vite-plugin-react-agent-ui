import { Outlet } from "@tanstack/react-router";

export function AuthLayout() {
  return <Outlet />;
}

export function Account() {
  return <input placeholder="Full name" />;
}
