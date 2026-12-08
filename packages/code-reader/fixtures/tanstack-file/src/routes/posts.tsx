import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/posts")({ component: Posts });

function Posts() {
  return (
    <div>
      <h2>All posts</h2>
      <Outlet />
    </div>
  );
}
