import { useAui } from "@assistant-ui/react"
import { Button, Group, Stack, Text, Title } from "@mantine/core"
import { IconSparkles } from "@tabler/icons-react"
import type { ReactNode } from "react"
import { PROMPTS, type PageKey } from "./prompts.ts"

function Suggestions({ page }: { page: PageKey }) {
  const aui = useAui()
  return (
    <Group gap="xs" data-agent-hidden="" aria-label="Suggested prompts">
      {PROMPTS[page].map((prompt) => (
        <Button
          key={prompt}
          variant="light"
          size="compact-sm"
          radius="xl"
          leftSection={<IconSparkles size={14} />}
          styles={{ label: { whiteSpace: "normal", textAlign: "left" }, root: { height: "auto", paddingBlock: 4 } }}
          onClick={() => aui.thread().composer().setText(prompt)}
        >
          {prompt}
        </Button>
      ))}
    </Group>
  )
}

function Page({ page, title, description, children }: { page: PageKey; title: string; description: string; children: ReactNode }) {
  return (
    <Stack gap="lg" maw={760}>
      <Stack gap={6}>
        <Title order={2}>{title}</Title>
        <Text c="dimmed">{description}</Text>
        <Suggestions page={page} />
      </Stack>
      {children}
    </Stack>
  )
}

export { Page }
