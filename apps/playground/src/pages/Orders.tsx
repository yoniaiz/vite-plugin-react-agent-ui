import { ActionIcon, Badge, Button, Card, Checkbox, Group, Menu, Pagination, Table, Text } from "@mantine/core"
import { notifications } from "@mantine/notifications"
import { IconCopy, IconDots, IconReceiptRefund, IconTrash, IconX } from "@tabler/icons-react"
import { useState } from "react"
import { Page } from "../Page.tsx"
import { useStore, type Order, type OrderStatus } from "../store.ts"

const PAGE_SIZE = 10
const STATUS_COLOR: Record<OrderStatus, string> = { Paid: "blue", Shipped: "teal", Refunded: "grape", Cancelled: "gray" }

const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" })

function newestFirst(a: Order, b: Order) {
  return b.date.localeCompare(a.date) || b.id - a.id
}

function RowMenu({ order }: { order: Order }) {
  const setOrderStatus = useStore((state) => state.setOrderStatus)
  const duplicateOrder = useStore((state) => state.duplicateOrder)
  const deleteOrder = useStore((state) => state.deleteOrder)
  const open = order.status === "Paid" || order.status === "Shipped"
  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray" aria-label={`Actions for order ${order.id}`}>
          <IconDots size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconReceiptRefund size={14} />} disabled={!open} onClick={() => setOrderStatus([order.id], "Refunded")}>
          Refund
        </Menu.Item>
        <Menu.Item leftSection={<IconX size={14} />} disabled={!open} onClick={() => setOrderStatus([order.id], "Cancelled")}>
          Cancel order
        </Menu.Item>
        <Menu.Item leftSection={<IconCopy size={14} />} onClick={() => duplicateOrder(order.id)}>
          Duplicate
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item
          color="red"
          leftSection={<IconTrash size={14} />}
          data-agent-confirm="This permanently deletes the order"
          onClick={() => {
            deleteOrder(order.id)
            notifications.show({ message: `Order ${order.id} deleted`, color: "red" })
          }}
        >
          Delete order
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}

function OrdersTable({ orders }: { orders: Order[] }) {
  const setOrderStatus = useStore((state) => state.setOrderStatus)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<number[]>([])
  const pages = Math.max(1, Math.ceil(orders.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const visible = orders.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const allOnPage = visible.length > 0 && visible.every((order) => selected.includes(order.id))
  const someOnPage = visible.some((order) => selected.includes(order.id))

  const bulk = (status: OrderStatus) => {
    setOrderStatus(selected, status)
    setSelected([])
  }

  return (
    <Card withBorder radius="md" padding="md">
      <Group justify="space-between" mb="sm">
        <Text size="sm" c="dimmed">
          {orders.length} orders · {selected.length} selected
        </Text>
        <Group gap="xs">
          <Button size="xs" variant="light" disabled={!selected.length} onClick={() => bulk("Shipped")}>
            Mark selected as shipped
          </Button>
          <Button size="xs" variant="light" color="gray" disabled={!selected.length} onClick={() => bulk("Cancelled")}>
            Cancel selected
          </Button>
        </Group>
      </Group>
      <Table highlightOnHover verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={40}>
              <Checkbox
                aria-label="Select all orders on this page"
                checked={allOnPage}
                indeterminate={someOnPage && !allOnPage}
                onChange={(event) => {
                  const ids = visible.map((order) => order.id)
                  setSelected(event.currentTarget.checked ? [...new Set([...selected, ...ids])] : selected.filter((id) => !ids.includes(id)))
                }}
              />
            </Table.Th>
            <Table.Th>Order</Table.Th>
            <Table.Th>Customer</Table.Th>
            <Table.Th>City</Table.Th>
            <Table.Th>Date</Table.Th>
            <Table.Th ta="right">Total</Table.Th>
            <Table.Th>Status</Table.Th>
            <Table.Th w={40} />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {visible.map((order) => (
            <Table.Tr key={order.id}>
              <Table.Td>
                <Checkbox
                  aria-label={`Select order ${order.id}`}
                  checked={selected.includes(order.id)}
                  onChange={(event) =>
                    setSelected(event.currentTarget.checked ? [...selected, order.id] : selected.filter((id) => id !== order.id))
                  }
                />
              </Table.Td>
              <Table.Td>{order.id}</Table.Td>
              <Table.Td>{order.customer}</Table.Td>
              <Table.Td>{order.city}</Table.Td>
              <Table.Td>{order.date}</Table.Td>
              <Table.Td ta="right">{money.format(order.total)}</Table.Td>
              <Table.Td>
                <Badge variant="light" color={STATUS_COLOR[order.status]}>
                  {order.status}
                </Badge>
              </Table.Td>
              <Table.Td>
                <RowMenu order={order} />
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Group justify="center" mt="md">
        <Pagination total={pages} value={current} onChange={setPage} size="sm" />
      </Group>
    </Card>
  )
}

function Orders() {
  const orders = useStore((state) => state.orders)
  return (
    <Page
      page="orders"
      title="Table"
      description="60 orders over 6 pages, newest first, with a menu on each row and bulk select. “Delete order” is marked so a person must allow it in the chat."
    >
      <OrdersTable orders={[...orders].sort(newestFirst)} />
    </Page>
  )
}

export { Orders }
