import type { ReactNode } from "react";

type RouteOptions = Record<string, unknown>;
type AnyRoute = {
  lazy(fn: () => Promise<unknown>): AnyRoute;
  update(opts: RouteOptions): AnyRoute;
  addChildren(children: AnyRoute[]): AnyRoute;
};

export declare function createRootRoute(opts?: RouteOptions): AnyRoute;
export declare function createRootRouteWithContext<T>(): (opts?: RouteOptions) => AnyRoute;
export declare function createRoute(opts: RouteOptions): AnyRoute;
export declare function createFileRoute(id: string): (opts?: RouteOptions) => AnyRoute;
export declare function createLazyFileRoute(id: string): (opts?: RouteOptions) => AnyRoute;
export declare function createLazyRoute(id: string): (opts?: RouteOptions) => AnyRoute;
export declare function createRouter(opts: { routeTree: AnyRoute }): unknown;
export declare function Link(props: { to: string; params?: Record<string, string>; children?: ReactNode }): ReactNode;
export declare function Outlet(): ReactNode;
export declare function useNavigate(): (opts: { to: string; params?: Record<string, string> }) => void;
