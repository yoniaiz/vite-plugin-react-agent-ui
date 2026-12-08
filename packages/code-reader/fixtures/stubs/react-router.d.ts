import type { ComponentType, ReactNode } from "react";

export interface RouteObject {
  path?: string;
  index?: boolean;
  id?: string;
  element?: ReactNode;
  Component?: ComponentType;
  lazy?: () => Promise<unknown>;
  children?: RouteObject[];
}

export declare function createBrowserRouter(routes: RouteObject[]): unknown;
export declare function createRoutesFromElements(children: ReactNode): RouteObject[];
export declare function RouterProvider(props: { router: unknown }): ReactNode;
export declare function BrowserRouter(props: { children?: ReactNode }): ReactNode;
export declare function Routes(props: { children?: ReactNode }): ReactNode;
export declare function Route(props: {
  path?: string;
  index?: boolean;
  element?: ReactNode;
  Component?: ComponentType;
  children?: ReactNode;
}): ReactNode;
export declare function Link(props: { to: string; children?: ReactNode; className?: string }): ReactNode;
export declare function NavLink(props: { to: string; children?: ReactNode; end?: boolean }): ReactNode;
export declare function Navigate(props: { to: string; replace?: boolean }): ReactNode;
export declare function Outlet(): ReactNode;
export declare function useNavigate(): (to: string) => void;
export declare function useParams(): Record<string, string | undefined>;
