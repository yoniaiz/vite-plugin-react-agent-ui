import { Button as KitButton, Card } from "design-kit";
import { Button } from "../legacy/Button";
import { Panel } from "../components/Panel";
import { Tag } from "../components/Tag";

export function Settings() {
  return (
    <Panel title="Settings" tone="warning" onClose={() => undefined}>
      <Card padding={8}>
        <Card.Section>
          <Card.Title order={3}>Plan</Card.Title>
          <Tag label="Pro" color="green" />
        </Card.Section>
      </Card>
      <KitButton variant="light">Save</KitButton>
      <KitButton variant="outline" disabled>
        Reset
      </KitButton>
      <Button primary>Old save</Button>
    </Panel>
  );
}
