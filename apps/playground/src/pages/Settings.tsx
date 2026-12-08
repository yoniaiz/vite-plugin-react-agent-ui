import { Accordion, Card, Select, Stack, Switch, Tabs, Text } from "@mantine/core"
import { Page } from "../Page.tsx"
import { useStore } from "../store.ts"

function Settings() {
  const settings = useStore((state) => state.settings)
  const setSetting = useStore((state) => state.setSetting)

  return (
    <Page
      page="settings"
      title="Hidden things"
      description="Tabs and collapsed sections. Debug logging lives in the Developer section, which is closed, inside the Advanced tab, which is not open either. The agent opens them itself."
    >
      <Card withBorder radius="md" padding="lg">
        <Tabs defaultValue="general">
          <Tabs.List>
            <Tabs.Tab value="general">General</Tabs.Tab>
            <Tabs.Tab value="notifications">Notifications</Tabs.Tab>
            <Tabs.Tab value="privacy">Privacy</Tabs.Tab>
            <Tabs.Tab value="advanced">Advanced</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="general" pt="md">
            <Select label="Language" data={["English", "Deutsch", "Français", "Español", "עברית"]} value={settings.language} onChange={(value) => setSetting("language", value ?? "English")} />
          </Tabs.Panel>

          <Tabs.Panel value="notifications" pt="md">
            <Stack>
              <Switch label="Email digest" checked={settings.emailDigest} onChange={(event) => setSetting("emailDigest", event.currentTarget.checked)} />
              <Switch label="Push alerts" checked={settings.pushAlerts} onChange={(event) => setSetting("pushAlerts", event.currentTarget.checked)} />
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="privacy" pt="md">
            <Switch label="Share usage data" checked={settings.shareUsage} onChange={(event) => setSetting("shareUsage", event.currentTarget.checked)} />
          </Tabs.Panel>

          <Tabs.Panel value="advanced" pt="md">
            <Accordion variant="separated">
              <Accordion.Item value="performance">
                <Accordion.Control>Performance</Accordion.Control>
                <Accordion.Panel>
                  <Select label="Cache size" data={["64 MB", "256 MB", "1 GB"]} value={settings.cacheSize} onChange={(value) => setSetting("cacheSize", value ?? "256 MB")} />
                </Accordion.Panel>
              </Accordion.Item>
              <Accordion.Item value="developer">
                <Accordion.Control>Developer</Accordion.Control>
                <Accordion.Panel>
                  <Stack>
                    <Switch label="Debug logging" checked={settings.debugLogging} onChange={(event) => setSetting("debugLogging", event.currentTarget.checked)} />
                    <Select label="Log level" data={["Errors", "Warnings", "Info", "Verbose"]} value={settings.logLevel} onChange={(value) => setSetting("logLevel", value ?? "Warnings")} />
                  </Stack>
                </Accordion.Panel>
              </Accordion.Item>
              <Accordion.Item value="retention">
                <Accordion.Control>Data retention</Accordion.Control>
                <Accordion.Panel>
                  <Select label="Keep logs for (days)" data={["7", "30", "90", "365"]} value={settings.keepLogsDays} onChange={(value) => setSetting("keepLogsDays", value ?? "30")} />
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>
          </Tabs.Panel>
        </Tabs>
        <Text size="xs" c="dimmed" mt="md">
          Changes save as you make them.
        </Text>
      </Card>
    </Page>
  )
}

export { Settings }
