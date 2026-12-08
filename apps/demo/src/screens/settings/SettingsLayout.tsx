import { Tabs } from "@mantine/core";
import { Outlet, useLocation, useNavigate } from "react-router";
import { PageHeader } from "../../components/PageHeader";

const TABS = [
  { value: "profile", label: "Profile" },
  { value: "notifications", label: "Notifications" },
  { value: "team", label: "Team" },
];

export function SettingsLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const current = pathname.split("/")[2] ?? "profile";

  return (
    <>
      <PageHeader title="Settings" description="Manage your account, alerts and who has access." />
      <Tabs value={current} onChange={(value) => navigate(`/settings/${value}`)} mb="lg">
        <Tabs.List>
          {TABS.map((tab) => (
            <Tabs.Tab key={tab.value} value={tab.value}>
              {tab.label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
      <Outlet />
    </>
  );
}
