import { createRootRoute, createRoute, createRouter, Link, Outlet } from "@tanstack/react-router";
import { Home } from "./pages/Home";
import { PostsLayout, PostsIndex } from "./pages/Posts";
import { PostPage } from "./pages/PostPage";
import { AuthLayout, Account } from "./pages/Auth";

function Root() {
  return (
    <>
      <nav>
        <Link to="/">Home</Link>
        <Link to="/posts">Posts</Link>
        <Link to="/settings">Settings</Link>
      </nav>
      <Outlet />
    </>
  );
}

const rootRoute = createRootRoute({ component: Root });

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Home });

const postsRoute = createRoute({ getParentRoute: () => rootRoute, path: "posts", component: PostsLayout });

const postsIndexRoute = createRoute({ getParentRoute: () => postsRoute, path: "/", component: PostsIndex });

const postRoute = createRoute({ getParentRoute: () => postsRoute, path: "$postId", component: PostPage });

const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: "settings" }).lazy(() =>
  import("./settings.lazy").then((d) => d.Route),
);

const authRoute = createRoute({ getParentRoute: () => rootRoute, id: "_auth", component: AuthLayout });

const accountRoute = createRoute({ getParentRoute: () => authRoute, path: "account", component: Account });

const routeTree = rootRoute.addChildren([
  indexRoute,
  postsRoute.addChildren([postsIndexRoute, postRoute]),
  settingsRoute,
  authRoute.addChildren([accountRoute]),
]);

export const router = createRouter({ routeTree });
