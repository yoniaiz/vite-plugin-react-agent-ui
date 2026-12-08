import type { ReactNode } from "react";
import { Card, Title } from "ui-kit";

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <div>
        <Title order={2}>{title}</Title>
      </div>
      <div>{children}</div>
    </Card>
  );
}
