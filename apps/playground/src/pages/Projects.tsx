import { Badge, Button, Card, Group, Stack, Table, Text } from "@mantine/core"
import { notifications } from "@mantine/notifications"
import { useState } from "react"
import { Page } from "../Page.tsx"
import { useStore, type Project } from "../store.ts"

const UNDO_MS = 5000

function Projects() {
  const projects = useStore((state) => state.projects)
  const setArchived = useStore((state) => state.setArchived)
  const [pending, setPending] = useState<number[]>([])

  const archive = (project: Project) => {
    let undone = false
    const id = `archive-${project.id}`
    setPending((list) => [...list, project.id])
    notifications.show({
      id,
      autoClose: UNDO_MS,
      message: (
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm">Archived “{project.name}”</Text>
          <Button
            size="compact-xs"
            variant="subtle"
            onClick={() => {
              undone = true
              notifications.hide(id)
            }}
          >
            Undo
          </Button>
        </Group>
      ),
      onClose: () => {
        if (!undone) setArchived(project.id, true)
        setPending((list) => list.filter((entry) => entry !== project.id))
      },
    })
  }

  const active = projects.filter((project) => !project.archived)
  const archived = projects.filter((project) => project.archived)

  return (
    <Page
      page="projects"
      title="Undoable action"
      description="Archiving shows an “Archived · Undo” notice for 5 seconds and only takes effect when the notice closes. The agent waits for it, and can press Undo."
    >
      <Card withBorder radius="md" padding="md">
        <Text size="sm" fw={600} mb="xs">
          Active projects
        </Text>
        <Table verticalSpacing="xs">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Project</Table.Th>
              <Table.Th>Owner</Table.Th>
              <Table.Th w={120} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody data-testid="active-projects">
            {active.map((project) => {
              const waiting = pending.includes(project.id)
              return (
                <Table.Tr key={project.id} opacity={waiting ? 0.5 : 1}>
                  <Table.Td>{project.name}</Table.Td>
                  <Table.Td>{project.owner}</Table.Td>
                  <Table.Td ta="right">
                    {waiting ? (
                      <Badge variant="light" color="yellow">
                        Archiving…
                      </Badge>
                    ) : (
                      <Button size="xs" variant="light" onClick={() => archive(project)}>
                        Archive
                      </Button>
                    )}
                  </Table.Td>
                </Table.Tr>
              )
            })}
          </Table.Tbody>
        </Table>
      </Card>
      <Card withBorder radius="md" padding="md" bg="var(--mantine-color-gray-0)">
        <Text size="sm" fw={600} mb={4}>
          Archived
        </Text>
        <Stack gap={2} data-testid="archived-projects">
          {archived.map((project) => (
            <Text size="sm" key={project.id}>
              {project.name}
            </Text>
          ))}
        </Stack>
      </Card>
    </Page>
  )
}

export { Projects }
