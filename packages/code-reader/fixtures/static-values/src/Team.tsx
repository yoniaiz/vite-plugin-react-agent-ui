import { ActionIcon, Menu, SegmentedControl, Tabs } from "ui-kit";
import { FILTERS, ROLE_LABELS } from "./data";
import { useMembers } from "./useMembers";

const TABS = ["Members", "Invites"];

export function Team() {
  const members = useMembers();

  return (
    <div>
      <Tabs>
        <Tabs.List>
          {TABS.map((tab) => (
            <Tabs.Tab key={tab} value={tab}>
              {tab}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
      <SegmentedControl data={FILTERS} />
      <p>{ROLE_LABELS.admin}</p>
      {members.map((member) => (
        <div key={member.id}>
          <span>{member.name}</span>
          <Menu>
            <Menu.Target>
              <ActionIcon aria-label="Member actions">...</ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item>Make admin</Menu.Item>
              <Menu.Item>Remove from team</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </div>
      ))}
    </div>
  );
}
