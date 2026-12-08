import { Center, Loader } from "@mantine/core";
import { createBrowserRouter, Navigate } from "react-router";
import { AppLayout } from "./components/AppLayout";
import { CustomersScreen } from "./screens/Customers";
import { DashboardScreen } from "./screens/Dashboard";
import { InvoiceDetailScreen } from "./screens/InvoiceDetail";
import { InvoicesScreen } from "./screens/Invoices";
import { NewCustomerScreen } from "./screens/NewCustomer";
import { NotFoundScreen } from "./screens/NotFound";
import { NotificationSettings } from "./screens/settings/NotificationSettings";
import { ProfileSettings } from "./screens/settings/ProfileSettings";
import { SettingsLayout } from "./screens/settings/SettingsLayout";
import { TeamSettings } from "./screens/settings/TeamSettings";
import { SupportChatScreen } from "./screens/SupportChat";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: AppLayout,
    ErrorBoundary: NotFoundScreen,
    HydrateFallback: () => (
      <Center h="100vh">
        <Loader />
      </Center>
    ),
    children: [
      { index: true, Component: DashboardScreen },
      {
        path: "invoices",
        children: [
          { index: true, Component: InvoicesScreen },
          { path: ":id", Component: InvoiceDetailScreen },
        ],
      },
      { path: "transactions", lazy: () => import("./screens/Transactions") },
      {
        path: "customers",
        children: [
          { index: true, Component: CustomersScreen },
          { path: "new", Component: NewCustomerScreen },
        ],
      },
      {
        path: "settings",
        Component: SettingsLayout,
        children: [
          { index: true, element: <Navigate to="profile" replace /> },
          { path: "profile", Component: ProfileSettings },
          { path: "notifications", Component: NotificationSettings },
          { path: "team", Component: TeamSettings },
        ],
      },
      { path: "support", Component: SupportChatScreen },
    ],
  },
]);
