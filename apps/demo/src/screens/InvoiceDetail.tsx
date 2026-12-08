import {
  Alert,
  Anchor,
  Button,
  Grid,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import { DateInput } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { IconArrowLeft, IconCheck, IconTrash } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { PageHeader } from "../components/PageHeader";
import { SectionCard } from "../components/SectionCard";
import { StatusBadge } from "../components/StatusBadge";
import { useCustomer, useInvoice } from "../data/hooks";
import { deleteInvoice, markInvoicePaid, selectInvoice, updateInvoice } from "../data/store";
import type { InvoiceView, StoredInvoiceStatus } from "../data/types";
import { formatDate, formatMoney } from "../format";

interface InvoiceFormValues {
  amount: number | string;
  dueOn: string | null;
  status: StoredInvoiceStatus;
  note: string;
}

const STATUS_OPTIONS = [
  { value: "open", label: "Open" },
  { value: "paid", label: "Paid" },
];

function InvoiceForm({ invoice }: { invoice: InvoiceView }) {
  const [saving, setSaving] = useState(false);
  const form = useForm<InvoiceFormValues>({
    mode: "controlled",
    initialValues: {
      amount: invoice.amount,
      dueOn: invoice.dueOn,
      status: invoice.status === "paid" ? "paid" : "open",
      note: invoice.note,
    },
    validate: {
      amount: (value) => (typeof value === "number" && value > 0 ? null : "Enter an amount greater than zero"),
      dueOn: (value) => (value ? null : "Choose a due date"),
    },
  });

  async function handleSubmit(values: InvoiceFormValues) {
    setSaving(true);
    try {
      await updateInvoice(invoice.id, {
        amount: Number(values.amount),
        dueOn: values.dueOn ?? invoice.dueOn,
        status: values.status,
        note: values.note,
      });
      form.resetDirty();
      notifications.show({ color: "teal", title: "Invoice saved", message: `${invoice.number} was updated.` });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <Grid>
          <Grid.Col span={{ base: 12, sm: 6 }}>
            <NumberInput
              label="Amount"
              prefix="$"
              thousandSeparator=","
              decimalScale={2}
              min={0}
              key={form.key("amount")}
              {...form.getInputProps("amount")}
            />
          </Grid.Col>
          <Grid.Col span={{ base: 12, sm: 6 }}>
            <DateInput
              label="Due date"
              valueFormat="MMM D, YYYY"
              key={form.key("dueOn")}
              {...form.getInputProps("dueOn")}
            />
          </Grid.Col>
          <Grid.Col span={{ base: 12, sm: 6 }}>
            <Select
              label="Status"
              description="Open invoices past their due date show as overdue."
              data={STATUS_OPTIONS}
              allowDeselect={false}
              key={form.key("status")}
              {...form.getInputProps("status")}
            />
          </Grid.Col>
        </Grid>
        <Textarea
          label="Note"
          placeholder="Visible to your team only"
          autosize
          minRows={3}
          key={form.key("note")}
          {...form.getInputProps("note")}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={() => form.reset()} disabled={!form.isDirty() || saving}>
            Discard
          </Button>
          <Button type="submit" loading={saving}>
            Save changes
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

export function InvoiceDetailScreen() {
  const { id } = useParams();
  const invoice = useInvoice(id);
  const customer = useCustomer(invoice?.customerId);
  const navigate = useNavigate();
  const [confirmOpened, confirm] = useDisclosure(false);
  const [deleting, setDeleting] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);

  useEffect(() => {
    if (id) {
      selectInvoice(id);
    }
  }, [id]);

  if (!invoice) {
    return (
      <>
        <PageHeader title="Invoice not found" />
        <Alert color="gray" title="This invoice doesn't exist">
          It may have been deleted.{" "}
          <Anchor component={Link} to="/invoices">
            Back to invoices
          </Anchor>
        </Alert>
      </>
    );
  }

  async function handleMarkPaid() {
    if (!invoice) {
      return;
    }
    setMarkingPaid(true);
    try {
      await markInvoicePaid(invoice.id);
      notifications.show({ color: "teal", title: "Marked as paid", message: `${invoice.number} is now paid.` });
    } finally {
      setMarkingPaid(false);
    }
  }

  async function handleDelete() {
    if (!invoice) {
      return;
    }
    setDeleting(true);
    await deleteInvoice(invoice.id);
    setDeleting(false);
    confirm.close();
    notifications.show({ title: "Invoice deleted", message: `${invoice.number} was deleted.` });
    navigate("/invoices");
  }

  return (
    <>
      <Anchor component={Link} to="/invoices" size="sm" mb="xs" display="inline-flex" style={{ alignItems: "center", gap: 4 }}>
        <IconArrowLeft size={14} /> Invoices
      </Anchor>
      <PageHeader
        title={invoice.number}
        description={`${invoice.customerName} · issued ${formatDate(invoice.issuedOn)}`}
        actions={
          <>
            {invoice.status !== "paid" && (
              <Button
                variant="light"
                color="teal"
                leftSection={<IconCheck size={16} />}
                loading={markingPaid}
                onClick={handleMarkPaid}
              >
                Mark as paid
              </Button>
            )}
            <Button variant="subtle" color="red" leftSection={<IconTrash size={16} />} onClick={confirm.open}>
              Delete
            </Button>
          </>
        }
      />

      <Grid>
        <Grid.Col span={{ base: 12, md: 8 }}>
          <SectionCard title="Edit invoice" description="Changes are saved to the invoice right away.">
            <InvoiceForm key={`${invoice.id}-${invoice.status}`} invoice={invoice} />
          </SectionCard>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <SectionCard title="Summary">
            <Stack gap="xs">
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  Status
                </Text>
                <StatusBadge status={invoice.status} />
              </Group>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  Amount
                </Text>
                <Text size="sm" fw={600}>
                  {formatMoney(invoice.amount)}
                </Text>
              </Group>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  Due
                </Text>
                <Text size="sm">{formatDate(invoice.dueOn)}</Text>
              </Group>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  Billed to
                </Text>
                <Text size="sm">{customer?.name}</Text>
              </Group>
              <Text size="xs" c="dimmed">
                {customer?.email}
              </Text>
            </Stack>
          </SectionCard>
        </Grid.Col>
      </Grid>

      <Modal opened={confirmOpened} onClose={confirm.close} title="Delete invoice" centered>
        <Text size="sm" mb="lg">
          Delete {invoice.number} for {invoice.customerName}? This can't be undone.
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={confirm.close} disabled={deleting}>
            Cancel
          </Button>
          <Button color="red" onClick={handleDelete} loading={deleting}>
            Delete invoice
          </Button>
        </Group>
      </Modal>
    </>
  );
}
