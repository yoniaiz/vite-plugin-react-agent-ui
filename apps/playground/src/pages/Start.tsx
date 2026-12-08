import { Card, SimpleGrid, Text } from "@mantine/core"
import { Link } from "react-router"
import { Page } from "../Page.tsx"
import { PAGES } from "../pages.ts"

function Start() {
  return (
    <Page
      page="start"
      title="Navigation"
      description="Ask for something on any page, from any page. The agent moves through the app's own router, so one message can span several pages."
    >
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        {PAGES.filter((page) => page.path !== "/").map((page) => (
          <Card key={page.path} withBorder radius="md" padding="md" component={Link} to={page.path}>
            <Text fw={600}>{page.label}</Text>
            <Text size="sm" c="dimmed">
              {page.summary}
            </Text>
          </Card>
        ))}
      </SimpleGrid>
    </Page>
  )
}

export { Start }
