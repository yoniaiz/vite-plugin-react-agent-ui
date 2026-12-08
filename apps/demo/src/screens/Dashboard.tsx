import { Anchor, Group, Progress, SimpleGrid, Stack, Table, Text } from "@mantine/core";
import { useMemo } from "react";
import { Link } from "react-router";
import { PageHeader } from "../components/PageHeader";
import { SectionCard } from "../components/SectionCard";
import { daysOverdue, useCustomers, useInvoices, useOpenInvoice, useTransactions } from "../data/hooks";
import { formatDate, formatMoney } from "../format";

const MONTHS_SHOWN = 6;

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

export function DashboardScreen() {
  const invoices = useInvoices();
  const customers = useCustomers();
  const transactions = useTransactions();
  const openInvoice = useOpenInvoice();

  const open = invoices.filter((invoice) => invoice.status === "open");
  const overdue = invoices.filter((invoice) => invoice.status === "overdue");
  const paid = invoices.filter((invoice) => invoice.status === "paid");

  const monthly = useMemo(() => {
    const totals = new Map<string, number>();
    for (const transaction of transactions) {
      if (transaction.kind !== "payment") {
        continue;
      }
      const month = transaction.date.slice(0, 7);
      totals.set(month, (totals.get(month) ?? 0) + transaction.amount);
    }
    return [...totals.entries()].sort(([a], [b]) => b.localeCompare(a)).slice(0, MONTHS_SHOWN);
  }, [transactions]);

  const bestMonth = Math.max(...monthly.map(([, total]) => total));

  return (
    <>
      <PageHeader title="Dashboard" description="A summary of billing activity across your workspace." />

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} mb="lg">
        <SectionCard title="Outstanding" description={`${open.length} open invoices`}>
          <Text className="app-stat-value">{formatMoney(sum(open.map((invoice) => invoice.amount)))}</Text>
        </SectionCard>
        <SectionCard title="Overdue" description={`${overdue.length} invoices past due`}>
          <Text className="app-stat-value" c="red.7">
            {formatMoney(sum(overdue.map((invoice) => invoice.amount)))}
          </Text>
        </SectionCard>
        <SectionCard title="Collected" description={`${paid.length} paid invoices`}>
          <Text className="app-stat-value">{formatMoney(sum(paid.map((invoice) => invoice.amount)))}</Text>
        </SectionCard>
        <SectionCard title="Customers" description="Active accounts">
          <Text className="app-stat-value">{customers.length}</Text>
        </SectionCard>
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <SectionCard title="Revenue by month" description="Card and bank payments received">
          <Stack gap="sm">
            {monthly.map(([month, total]) => (
              <div key={month}>
                <Group justify="space-between" mb={4}>
                  <Text size="sm">{formatDate(`${month}-01`).replace(/ \d+,/, "")}</Text>
                  <Text size="sm" fw={600}>
                    {formatMoney(total)}
                  </Text>
                </Group>
                <Progress value={(total / bestMonth) * 100} size="sm" />
              </div>
            ))}
          </Stack>
        </SectionCard>

        <SectionCard
          title="Overdue invoices"
          description="Oldest first"
          padded={false}
          action={
            <Anchor component={Link} to="/invoices?status=overdue" size="sm">
              View all
            </Anchor>
          }
        >
          {overdue.length === 0 ? (
            <Text c="dimmed" size="sm" p="md">
              Nothing is overdue. Nice work.
            </Text>
          ) : (
            <Table highlightOnHover verticalSpacing="xs">
              <Table.Tbody>
                {[...overdue]
                  .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
                  .slice(0, 6)
                  .map((invoice) => (
                    <Table.Tr key={invoice.id} className="app-clickable-row" onClick={() => openInvoice(invoice.id)}>
                      <Table.Td>
                        <Text size="sm" fw={500}>
                          {invoice.customerName}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {invoice.number} · due {formatDate(invoice.dueOn)}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c="red.7">
                          {daysOverdue(invoice.dueOn)} days late
                        </Text>
                      </Table.Td>
                      <Table.Td ta="right">
                        <Text size="sm" fw={600}>
                          {formatMoney(invoice.amount)}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  ))}
              </Table.Tbody>
            </Table>
          )}
        </SectionCard>
      </SimpleGrid>
    </>
  );
}
