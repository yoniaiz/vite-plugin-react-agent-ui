import { ComposerPrimitive, ErrorPrimitive, MessagePrimitive, ThreadPrimitive, useAui, useAuiState } from "@assistant-ui/react"
import { ActionIcon, Box, Button, Group, Stack, Text, Tooltip } from "@mantine/core"
import { IconArrowUp, IconPlayerStopFilled, IconRobot } from "@tabler/icons-react"

function UserMessage() {
  return (
    <MessagePrimitive.Root className="message user" data-role="user">
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  )
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="message assistant" data-role="assistant">
      <MessagePrimitive.Parts />
      <MessagePrimitive.Error>
        <ErrorPrimitive.Root className="message-error" role="alert">
          <ErrorPrimitive.Message />
        </ErrorPrimitive.Root>
      </MessagePrimitive.Error>
    </MessagePrimitive.Root>
  )
}

function Empty() {
  return (
    <Stack align="center" gap={6} mt="xl" px="md" c="dimmed">
      <IconRobot size={32} stroke={1.5} />
      <Text size="sm" ta="center">
        Ask for something on the page, or pick a suggested prompt on the left.
      </Text>
    </Stack>
  )
}

function Chat() {
  const aui = useAui()
  const running = useAuiState(
    ({ thread }) =>
      thread.isRunning || (thread.messages.at(-1)?.content ?? []).some((part) => part.type === "tool-call" && part.result === undefined)
  )
  const empty = useAuiState(({ thread }) => thread.messages.length === 0)

  return (
    <Box className="chat" data-agent-hidden="" data-running={running ? "true" : "false"} aria-label="Assistant">
      <Group justify="space-between" px="md" py="sm" className="chat-header">
        <Group gap={8}>
          <IconRobot size={18} />
          <Text fw={600}>Assistant</Text>
        </Group>
        <Button size="compact-xs" variant="subtle" color="gray" disabled={running || empty} onClick={() => aui.thread().reset()}>
          New chat
        </Button>
      </Group>
      <ThreadPrimitive.Root className="thread">
        <ThreadPrimitive.Viewport className="viewport">
          {empty && <Empty />}
          <ThreadPrimitive.Messages components={{ UserMessage, AssistantMessage }} />
        </ThreadPrimitive.Viewport>
        <ComposerPrimitive.Root className="composer">
          <ComposerPrimitive.Input className="composer-input" placeholder="Ask the agent to do something…" aria-label="Message to the assistant" rows={2} autoFocus />
          {running ? (
            <Tooltip label="Stop">
              <ActionIcon size="lg" radius="xl" color="dark" aria-label="Stop" onClick={() => aui.thread().cancelRun()}>
                <IconPlayerStopFilled size={16} />
              </ActionIcon>
            </Tooltip>
          ) : (
            <ComposerPrimitive.Send asChild>
              <ActionIcon size="lg" radius="xl" aria-label="Send">
                <IconArrowUp size={18} />
              </ActionIcon>
            </ComposerPrimitive.Send>
          )}
        </ComposerPrimitive.Root>
      </ThreadPrimitive.Root>
    </Box>
  )
}

export { Chat }
