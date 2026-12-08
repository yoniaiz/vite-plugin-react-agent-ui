import { Avatar, Button, Group, Table, Text } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { Link } from "react-router";
import { PageHeader } from "../components/PageHeader";
import { SectionCard } from "../components/SectionCard";
import { useCustomers, useInvoices } from "../data/hooks";
import { formatDate, formatMoney } from "../format";

export function CustomersScreen() {
  const customers = useCustomers();
  const invoices = useInvoices();

  const balances = new Map<string, number>();
  for (const invoice of invoices) {
    if (invoice.status !== "paid") {
      balances.set(invoice.customerId, (balances.get(invoice.customerId) ?? 0) + invoice.amount);
    }
  }

  return (
    <>
      <PageHeader
        title="Customers"
        description="Companies you bill, with their open balance."
        actions={
          <Button component={Link} to="/customers/new" leftSection={<IconPlus size={16} />}>
            New customer
          </Button>
        }
      />

      <SectionCard title="All customers" description={`${customers.length} customers`} padded={false}>
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="sm" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Company</Table.Th>
                <Table.Th>Contact</Table.Th>
                <Table.Th>Country</Table.Th>
                <Table.Th>Customer since</Table.Th>
                <Table.Th ta="right">Open balance</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {customers.map((customer) => (
                <Table.Tr key={customer.id}>
                  <Table.Td>
                    <Group gap="sm" wrap="nowrap">
                      <Avatar size="sm" radius="xl" color="brand" name={customer.company} />
                      <Text size="sm" fw={500}>
                        {customer.company}
                      </Text>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{customer.name}</Text>
                    <Text size="xs" c="dimmed">
                      {customer.email}
                    </Text>
                  </Table.Td>
                  <Table.Td>{customer.country}</Table.Td>
                  <Table.Td>{formatDate(customer.createdOn)}</Table.Td>
                  <Table.Td ta="right">{formatMoney(balances.get(customer.id) ?? 0)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </SectionCard>
    </>
  );
}
