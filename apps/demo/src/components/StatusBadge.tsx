import { Badge } from "@mantine/core";
import type { InvoiceStatus } from "../data/types";

const COLORS: Record<InvoiceStatus, string> = {
  paid: "teal",
  open: "blue",
  overdue: "red",
};

const LABELS: Record<InvoiceStatus, string> = {
  paid: "Paid",
  open: "Open",
  overdue: "Overdue",
};

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <Badge color={COLORS[status]} variant="light" radius="sm">
      {LABELS[status]}
    </Badge>
  );
}
