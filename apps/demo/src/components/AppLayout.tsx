import { AppShell, Avatar, Burger, Group, NavLink, ScrollArea, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconFileInvoice,
  IconLayoutDashboard,
  IconMessageCircle,
  IconReceipt2,
  IconSettings,
  IconUsers,
} from "@tabler/icons-react";
import { NavLink as RouterNavLink, Outlet, useLocation } from "react-router";
import { useProfile } from "../data/hooks";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: IconLayoutDashboard },
  { to: "/invoices", label: "Invoices", icon: IconFileInvoice },
  { to: "/transactions", label: "Transactions", icon: IconReceipt2 },
  { to: "/customers", label: "Customers", icon: IconUsers },
  { to: "/support", label: "Support", icon: IconMessageCircle },
  { to: "/settings", label: "Settings", icon: IconSettings },
];

function isActive(pathname: string, to: string) {
  return to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
}

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { pathname } = useLocation();
  const profile = useProfile();

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 248, breakpoint: "sm", collapsed: { mobile: !opened } }}
      padding={0}
    >
      <AppShell.Header px="md">
        <Group h="100%" justify="space-between">
          <Group gap="sm">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <div className="app-brand">
              <span className="app-brand-mark">T</span>
              Tallyhouse
            </div>
          </Group>
          <Group gap="xs">
            <Text size="sm" c="dimmed" visibleFrom="sm">
              {profile.name}
            </Text>
            <Avatar color="brand" radius="xl" size="sm">
              {profile.name
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </Avatar>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <AppShell.Section grow component={ScrollArea}>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              component={RouterNavLink}
              to={item.to}
              label={item.label}
              leftSection={<item.icon size={18} stroke={1.6} />}
              active={isActive(pathname, item.to)}
              onClick={close}
              className="app-nav-link"
            />
          ))}
        </AppShell.Section>
        <AppShell.Section>
          <Text size="xs" c="dimmed" px="sm">
            Tallyhouse · Acme Workspace
          </Text>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <div className="app-page">
          <Outlet />
        </div>
      </AppShell.Main>
    </AppShell>
  );
}
