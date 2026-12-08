import { ActionIcon, Avatar, Badge, Button, Group, Menu, Modal, Table, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconDots, IconShieldCheck, IconUser, IconUserMinus } from "@tabler/icons-react";
import { useState } from "react";
import { SectionCard } from "../../components/SectionCard";
import { useTeam } from "../../data/hooks";
import { changeMemberRole, removeMember } from "../../data/store";
import type { TeamMember, TeamRole } from "../../data/types";
import { formatDate } from "../../format";

const ROLE_COLORS: Record<TeamRole, string> = {
  owner: "brand",
  admin: "grape",
  member: "gray",
};

export function TeamSettings() {
  const team = useTeam();
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRoleChange(member: TeamMember, role: TeamRole) {
    await changeMemberRole(member.id, role);
    notifications.show({ title: "Role updated", message: `${member.name} is now ${role === "admin" ? "an admin" : "a member"}.` });
  }

  async function handleRemove() {
    if (!removing) {
      return;
    }
    setBusy(true);
    await removeMember(removing.id);
    notifications.show({ title: "Member removed", message: `${removing.name} no longer has access.` });
    setBusy(false);
    setRemoving(null);
  }

  return (
    <>
      <SectionCard title="Team members" description={`${team.length} people have access to this workspace`} padded={false}>
        <Table.ScrollContainer minWidth={560}>
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Member</Table.Th>
                <Table.Th>Role</Table.Th>
                <Table.Th>Last active</Table.Th>
                <Table.Th w={48} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {team.map((member) => (
                <Table.Tr key={member.id}>
                  <Table.Td>
                    <Group gap="sm" wrap="nowrap">
                      <Avatar size="sm" radius="xl" name={member.name} color="initials" />
                      <div>
                        <Text size="sm" fw={500}>
                          {member.name}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {member.email}
                        </Text>
                      </div>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Badge variant="light" color={ROLE_COLORS[member.role]} tt="capitalize">
                      {member.role}
                    </Badge>
                  </Table.Td>
                  <Table.Td>{formatDate(member.lastActive)}</Table.Td>
                  <Table.Td>
                    {member.role !== "owner" && (
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon variant="subtle" color="gray" aria-label={`Actions for ${member.name}`}>
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          {member.role === "member" ? (
                            <Menu.Item
                              leftSection={<IconShieldCheck size={14} />}
                              onClick={() => handleRoleChange(member, "admin")}
                            >
                              Make admin
                            </Menu.Item>
                          ) : (
                            <Menu.Item leftSection={<IconUser size={14} />} onClick={() => handleRoleChange(member, "member")}>
                              Make member
                            </Menu.Item>
                          )}
                          <Menu.Divider />
                          <Menu.Item color="red" leftSection={<IconUserMinus size={14} />} onClick={() => setRemoving(member)}>
                            Remove from team
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </SectionCard>

      <Modal opened={removing !== null} onClose={() => setRemoving(null)} title="Remove team member" centered>
        <Text size="sm" mb="lg">
          Remove {removing?.name} from this workspace? They will lose access immediately.
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setRemoving(null)} disabled={busy}>
            Cancel
          </Button>
          <Button color="red" onClick={handleRemove} loading={busy}>
            Remove
          </Button>
        </Group>
      </Modal>
    </>
  );
}
