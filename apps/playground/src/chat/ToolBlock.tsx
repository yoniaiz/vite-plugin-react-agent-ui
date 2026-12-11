import type { ApprovalRequest } from "vite-plugin-react-agent-ui/tools"
import type { ToolCallMessagePartComponent } from "@assistant-ui/react"
import { Alert, Badge, Button, Code, Collapse, Group, Paper, Stack, Text, UnstyledButton } from "@mantine/core"
import { IconChevronDown, IconChevronRight, IconHandStop } from "@tabler/icons-react"
import { useState } from "react"

type Approval = { agentUIApproval: ApprovalRequest }

function isApproval(payload: unknown): payload is Approval {
  return !!payload && typeof payload === "object" && "agentUIApproval" in payload
}

function shown(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value, null, 2)
}

function outcome(result: unknown): { label: string; color: string } {
  if (result === undefined) return { label: "running", color: "yellow" }
  if (result && typeof result === "object" && "ok" in result && (result as { ok: unknown }).ok === false) return { label: "failed", color: "red" }
  return { label: "done", color: "teal" }
}

const ToolBlock: ToolCallMessagePartComponent = ({ toolName, args, result, interrupt, resume }) => {
  const [open, setOpen] = useState(false)
  const payload = interrupt?.payload
  const waiting = isApproval(payload) ? payload.agentUIApproval : null
  const state = waiting ? { label: "needs you", color: "orange" } : outcome(result)
  const script = args && typeof args === "object" && "script" in args ? String((args as { script: unknown }).script) : shown(args)

  return (
    <Paper withBorder radius="md" my={6} className="tool-block" data-tool={toolName}>
      <UnstyledButton onClick={() => setOpen(!open)} w="100%" px="sm" py={6} aria-expanded={open}>
        <Group gap={6} wrap="nowrap">
          {open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
          <Code>{toolName}</Code>
          <Badge size="xs" variant="light" color={state.color}>
            {state.label}
          </Badge>
        </Group>
      </UnstyledButton>
      <Collapse expanded={open}>
        <Stack gap={6} px="sm" pb="sm">
          <Text size="xs" c="dimmed">
            Input
          </Text>
          <Code block className="tool-code">
            {script}
          </Code>
          {result !== undefined && (
            <>
              <Text size="xs" c="dimmed">
                Result
              </Text>
              <Code block className="tool-code" data-part="result">
                {shown(result)}
              </Code>
            </>
          )}
        </Stack>
      </Collapse>
      {waiting && (
        <div role="group" aria-label="Approve the agent's step">
          <Alert color="orange" radius={0} icon={<IconHandStop size={18} />} title={waiting.confirm || "The agent needs your OK"}>
            <Text size="sm" mb="xs">
              {waiting.do} “{waiting.target}”
            </Text>
            <Group gap="xs">
              <Button size="xs" color="red" onClick={() => resume(true)}>
                Allow
              </Button>
              <Button size="xs" variant="default" onClick={() => resume(false)}>
                Deny
              </Button>
            </Group>
          </Alert>
        </div>
      )}
    </Paper>
  )
}

export { ToolBlock }
