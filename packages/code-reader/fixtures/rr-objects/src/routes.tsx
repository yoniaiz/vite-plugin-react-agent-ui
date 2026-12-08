import type { RouteObject } from "react-router";
import { lazy, Suspense } from "react";
import { AppLayout } from "./layout/AppLayout";
import { Home } from "./pages/Home";
import { SettingsLayout } from "./pages/settings/SettingsLayout";
import { Profile } from "./pages/settings/Profile";
import { Notifications } from "./pages/settings/Notifications";
import { ProjectDetail } from "./pages/ProjectDetail";
import { NotFound } from "./pages/NotFound";

const Billing = lazy(() => import("./pages/settings/Billing"));

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <Home /> },
      {
        path: "settings",
        element: <SettingsLayout />,
        children: [
          { index: true, element: <Profile /> },
          { path: "notifications", Component: Notifications },
          {
            path: "billing",
            element: (
              <Suspense fallback={null}>
                <Billing />
              </Suspense>
            ),
          },
        ],
      },
      { path: "projects/:projectId", element: <ProjectDetail /> },
      { path: "reports", lazy: () => import("./pages/Reports") },
      { path: "*", element: <NotFound /> },
    ],
  },
];
