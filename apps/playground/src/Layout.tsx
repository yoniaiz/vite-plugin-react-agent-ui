import { AppShell, Box, Button, Group, NavLink, Stack, Text, Title } from "@mantine/core"
import { notifications } from "@mantine/notifications"
import { IconRefresh } from "@tabler/icons-react"
import { Link, Outlet, useLocation } from "react-router"
import { Chat } from "./chat/Chat.tsx"
import { PAGES } from "./pages.ts"
import { useStore } from "./store.ts"

function Layout() {
  const location = useLocation()
  const version = useStore((state) => state.version)
  const reset = useStore((state) => state.reset)

  return (
    <AppShell navbar={{ width: 220, breakpoint: 0 }} aside={{ width: 420, breakpoint: 0 }} padding="xl">
      <AppShell.Navbar p="sm">
        <Stack gap={2} h="100%">
          <Box px="xs" py="sm">
            <Title order={4}>Playground</Title>
            <Text size="xs" c="dimmed">
              Ask the agent on the right
            </Text>
          </Box>
          <nav aria-label="Pages">
            {PAGES.map((page) => (
              <NavLink
                key={page.path}
                component={Link}
                to={page.path}
                label={page.label}
                description={page.summary}
                active={location.pathname === page.path}
              />
            ))}
          </nav>
          <Group mt="auto" p="xs" data-agent-hidden="">
            <Button
              size="xs"
              variant="default"
              leftSection={<IconRefresh size={14} />}
              fullWidth
              onClick={() => {
                reset()
                notifications.clean()
              }}
            >
              Reset demo data
            </Button>
          </Group>
        </Stack>
      </AppShell.Navbar>
      <AppShell.Main>
        <Box key={version}>
          <Outlet />
        </Box>
      </AppShell.Main>
      <AppShell.Aside>
        <Chat />
      </AppShell.Aside>
    </AppShell>
  )
}

export { Layout }
