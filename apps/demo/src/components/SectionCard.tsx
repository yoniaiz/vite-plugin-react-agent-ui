import { Card, Group, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

interface SectionCardProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  padded?: boolean;
}

export function SectionCard({ title, description, action, children, padded = true }: SectionCardProps) {
  return (
    <Card withBorder shadow="xs" padding={0} className="app-card">
      <Card.Section className="app-card-header" withBorder={false} inheritPadding={false}>
        <Group justify="space-between" wrap="nowrap">
          <div>
            <Title order={2} size="h5">
              {title}
            </Title>
            {description && (
              <Text c="dimmed" size="xs">
                {description}
              </Text>
            )}
          </div>
          {action}
        </Group>
      </Card.Section>
      <Card.Section p={padded ? "md" : 0} m={0}>
        {children}
      </Card.Section>
    </Card>
  );
}
