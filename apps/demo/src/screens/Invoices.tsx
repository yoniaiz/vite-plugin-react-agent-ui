import { Anchor, Group, SegmentedControl, Table, Text, TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { PageHeader } from "../components/PageHeader";
import { SectionCard } from "../components/SectionCard";
import { StatusBadge } from "../components/StatusBadge";
import { useInvoices, useOpenInvoice, useSelectedInvoiceId } from "../data/hooks";
import { selectInvoice } from "../data/store";
import type { InvoiceStatus } from "../data/types";
import { formatDate, formatMoney } from "../format";

const FILTERS = [
  { label: "All", value: "all" },
  { label: "Open", value: "open" },
  { label: "Overdue", value: "overdue" },
  { label: "Paid", value: "paid" },
];

export function InvoicesScreen() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const status = searchParams.get("status") ?? "all";
  const invoices = useInvoices(status === "all" ? undefined : (status as InvoiceStatus));
  const selectedId = useSelectedInvoiceId();
  const openInvoice = useOpenInvoice();

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? invoices.filter(
        (invoice) =>
          invoice.number.toLowerCase().includes(needle) || invoice.customerName.toLowerCase().includes(needle),
      )
    : invoices;

  return (
    <>
      <PageHeader title="Invoices" description="Track what customers owe and what has been paid." />

      <SectionCard
        title="All invoices"
        description={`${visible.length} shown`}
        padded={false}
        action={
          <Group gap="sm">
            <TextInput
              placeholder="Search invoices"
              aria-label="Search invoices"
              leftSection={<IconSearch size={14} />}
              size="xs"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
            <SegmentedControl
              size="xs"
              data={FILTERS}
              value={status}
              onChange={(value) => setSearchParams(value === "all" ? {} : { status: value })}
            />
          </Group>
        }
      >
        <Table.ScrollContainer minWidth={640}>
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Invoice</Table.Th>
                <Table.Th>Customer</Table.Th>
                <Table.Th ta="right">Amount</Table.Th>
                <Table.Th>Due date</Table.Th>
                <Table.Th>Status</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {visible.map((invoice) => (
                <Table.Tr
                  key={invoice.id}
                  className="app-clickable-row"
                  data-selected={invoice.id === selectedId}
                  onClick={() => openInvoice(invoice.id)}
                >
                  <Table.Td>
                    <Anchor
                      component={Link}
                      to={`/invoices/${invoice.id}`}
                      fw={500}
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation();
                        selectInvoice(invoice.id);
                      }}
                    >
                      {invoice.number}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>{invoice.customerName}</Table.Td>
                  <Table.Td ta="right">{formatMoney(invoice.amount)}</Table.Td>
                  <Table.Td>{formatDate(invoice.dueOn)}</Table.Td>
                  <Table.Td>
                    <StatusBadge status={invoice.status} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {visible.length === 0 && (
          <Text c="dimmed" size="sm" ta="center" p="xl">
            No invoices match this filter.
          </Text>
        )}
      </SectionCard>
    </>
  );
}
