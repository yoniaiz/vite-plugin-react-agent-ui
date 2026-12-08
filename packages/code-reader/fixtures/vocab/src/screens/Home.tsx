import { Button, Card, Table } from "design-kit";
import { Avatar } from "../components/Avatar";
import { Panel } from "../components/Panel";
import { SearchInput } from "../components/SearchInput";
import { Tag } from "../components/Tag";
import Toolbar from "../components/Toolbar";

const PEOPLE = [
  { name: "Ada", role: "Admin" },
  { name: "Grace", role: "Member" },
];

export function Home() {
  return (
    <>
      <Toolbar>
        <SearchInput placeholder="Search people" onSearch={(q) => console.log(q)} />
        <Button variant="filled" size="sm">
          Invite
        </Button>
      </Toolbar>

      <Panel title="People" tone="info">
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Role</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {PEOPLE.map((person) => (
              <Table.Tr key={person.name}>
                <Table.Td>
                  <Avatar name={person.name} size={24} />
                </Table.Td>
                <Table.Td>
                  <Tag label={person.role} color="green" />
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Panel>

      <Card withBorder padding={16}>
        <Card.Section inheritPadding>
          <Card.Title order={2}>Usage</Card.Title>
        </Card.Section>
        <Card.Section>
          <Tag label="Beta" />
        </Card.Section>
      </Card>
    </>
  );
}
