import { createFileRoute } from "@tanstack/react-router";
import { Route as rootRouteImport } from "./routes/__root";
import { Route as AuthRouteImport } from "./routes/_auth";
import { Route as PostsRouteImport } from "./routes/posts";
import { Route as IndexRouteImport } from "./routes/index";
import { Route as PostsIndexRouteImport } from "./routes/posts.index";
import { Route as PostsPostIdRouteImport } from "./routes/posts.$postId";
import { Route as AuthProfileRouteImport } from "./routes/_auth.profile";

const AboutLazyRouteImport = createFileRoute("/about")();

const AboutLazyRoute = AboutLazyRouteImport.update({
  id: "/about",
  path: "/about",
  getParentRoute: () => rootRouteImport,
} as any).lazy(() => import("./routes/about.lazy").then((d) => d.Route));
const AuthRoute = AuthRouteImport.update({
  id: "/_auth",
  getParentRoute: () => rootRouteImport,
} as any);
const PostsRoute = PostsRouteImport.update({
  id: "/posts",
  path: "/posts",
  getParentRoute: () => rootRouteImport,
} as any);
const IndexRoute = IndexRouteImport.update({
  id: "/",
  path: "/",
  getParentRoute: () => rootRouteImport,
} as any);
const PostsIndexRoute = PostsIndexRouteImport.update({
  id: "/",
  path: "/",
  getParentRoute: () => PostsRoute,
} as any);
const PostsPostIdRoute = PostsPostIdRouteImport.update({
  id: "/$postId",
  path: "/$postId",
  getParentRoute: () => PostsRoute,
} as any);
const AuthProfileRoute = AuthProfileRouteImport.update({
  id: "/profile",
  path: "/profile",
  getParentRoute: () => AuthRoute,
} as any);

const AuthRouteChildren = { AuthProfileRoute };
const AuthRouteWithChildren = AuthRoute._addFileChildren(AuthRouteChildren);
const PostsRouteChildren = { PostsIndexRoute, PostsPostIdRoute };
const PostsRouteWithChildren = PostsRoute._addFileChildren(PostsRouteChildren);

const rootRouteChildren = {
  IndexRoute,
  AuthRoute: AuthRouteWithChildren,
  PostsRoute: PostsRouteWithChildren,
  AboutLazyRoute,
};

export const routeTree = rootRouteImport._addFileChildren(rootRouteChildren);
