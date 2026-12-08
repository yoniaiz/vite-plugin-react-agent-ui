import { Badge, Group, Pagination, Select, Table, Text } from "@mantine/core";
import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { SectionCard } from "../components/SectionCard";
import { useTransactions } from "../data/hooks";
import type { TransactionKind } from "../data/types";
import { formatDate, formatMoney } from "../format";

const PAGE_SIZE = 25;

const KIND_COLORS: Record<TransactionKind, string> = {
  payment: "teal",
  refund: "orange",
  fee: "gray",
  payout: "violet",
};

const KIND_OPTIONS = [
  { value: "all", label: "All types" },
  { value: "payment", label: "Payments" },
  { value: "refund", label: "Refunds" },
  { value: "fee", label: "Fees" },
  { value: "payout", label: "Payouts" },
];

export function TransactionsScreen() {
  const transactions = useTransactions();
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState("all");

  const filtered = kind === "all" ? transactions : transactions.filter((transaction) => transaction.kind === kind);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <PageHeader title="Transactions" description="Every payment, refund, fee and payout on your accounts." />

      <SectionCard
        title="Activity"
        description={`${filtered.length.toLocaleString("en-US")} transactions`}
        padded={false}
        action={
          <Select
            size="xs"
            aria-label="Transaction type"
            data={KIND_OPTIONS}
            value={kind}
            allowDeselect={false}
            onChange={(value) => {
              setKind(value ?? "all");
              setPage(1);
            }}
            w={150}
          />
        }
      >
        <Table.ScrollContainer minWidth={640}>
          <Table striped verticalSpacing="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Date</Table.Th>
                <Table.Th>Description</Table.Th>
                <Table.Th>Type</Table.Th>
                <Table.Th>Account</Table.Th>
                <Table.Th ta="right">Amount</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((transaction) => (
                <Table.Tr key={transaction.id}>
                  <Table.Td>{formatDate(transaction.date)}</Table.Td>
                  <Table.Td>{transaction.description}</Table.Td>
                  <Table.Td>
                    <Badge variant="dot" color={KIND_COLORS[transaction.kind]} tt="capitalize">
                      {transaction.kind}
                    </Badge>
                  </Table.Td>
                  <Table.Td>{transaction.account}</Table.Td>
                  <Table.Td ta="right" c={transaction.amount < 0 ? "red.7" : undefined} ff="monospace">
                    {formatMoney(transaction.amount)}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        <Group justify="space-between" p="md">
          <Text size="sm" c="dimmed">
            Page {page} of {pageCount}
          </Text>
          <Pagination total={pageCount} value={page} onChange={setPage} size="sm" />
        </Group>
      </SectionCard>
    </>
  );
}

export { TransactionsScreen as Component };
