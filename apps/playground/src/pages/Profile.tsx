import { Button, Card, Group, Select, Stack, Switch, Text, TextInput } from "@mantine/core"
import { notifications } from "@mantine/notifications"
import { useState } from "react"
import { Page } from "../Page.tsx"
import { useStore } from "../store.ts"

const COUNTRIES = ["Germany", "France", "Spain", "Italy", "Netherlands", "Portugal", "United Kingdom", "United States", "Israel", "Japan"]

function Profile() {
  const saved = useStore((state) => state.profile)
  const saveProfile = useStore((state) => state.saveProfile)
  const [draft, setDraft] = useState(saved)

  return (
    <Page page="profile" title="Simple form" description="A profile form: text fields, a country select and a switch. The agent fills them and saves in one go.">
      <Card withBorder radius="md" padding="lg">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            saveProfile(draft)
            notifications.show({ message: "Profile saved", color: "teal" })
          }}
        >
          <Stack>
            <TextInput label="Name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.currentTarget.value })} />
            <TextInput label="Email" type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.currentTarget.value })} />
            <Select label="Country" data={COUNTRIES} value={draft.country} onChange={(country) => setDraft({ ...draft, country: country ?? "" })} />
            <Switch label="Newsletter" description="A short email every Friday" checked={draft.newsletter} onChange={(event) => setDraft({ ...draft, newsletter: event.currentTarget.checked })} />
            <Group justify="flex-end">
              <Button type="submit">Save profile</Button>
            </Group>
          </Stack>
        </form>
      </Card>
      <Card withBorder radius="md" padding="md" bg="var(--mantine-color-gray-0)" aria-label="Saved profile">
        <Text size="sm" fw={600} mb={4}>
          Saved profile
        </Text>
        <Text size="sm" data-testid="saved-profile">
          {saved.name} · {saved.email} · {saved.country} · newsletter {saved.newsletter ? "on" : "off"}
        </Text>
      </Card>
    </Page>
  )
}

export { Profile }
