import { Autocomplete, Button, Card, Checkbox, Group, MultiSelect, SimpleGrid, Stack, Text, TextInput, Title } from "@mantine/core"
import { useForm } from "@mantine/form"
import { Page } from "../Page.tsx"
import { useStore, type Shipment } from "../store.ts"

const CITIES = ["London", "Oxford", "Cambridge", "Manchester", "Milton Keynes", "Berlin", "Munich", "Paris", "Lyon", "Madrid", "Barcelona", "Lisbon"]
const OPTIONS = ["Gift wrap", "Leave at door", "Signature required", "Eco packaging", "Evening delivery"]
const DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/

const EMPTY: Shipment = {
  fullName: "",
  phone: "",
  street: "",
  city: "",
  deliveryDate: "",
  options: [],
  billingDifferent: false,
  billingName: "",
  billingStreet: "",
  billingCity: "",
}

function dateError(value: string) {
  const match = DATE_PATTERN.exec(value)
  if (!match) return "Use DD/MM/YYYY"
  const [, day, month, year] = match.map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1) return "Not a real date"
  return null
}

function Checkout() {
  const shipments = useStore((state) => state.shipments)
  const placeShipment = useStore((state) => state.placeShipment)
  const form = useForm<Shipment>({
    mode: "controlled",
    initialValues: EMPTY,
    validate: {
      fullName: (value) => (value.trim() ? null : "Full name is required"),
      phone: (value) => (value.trim() ? null : "Phone is required"),
      street: (value) => (value.trim() ? null : "Street is required"),
      city: (value) => (value.trim() ? null : "City is required"),
      deliveryDate: dateError,
      billingName: (value, values) => (values.billingDifferent && !value.trim() ? "Billing name is required" : null),
      billingStreet: (value, values) => (values.billingDifferent && !value.trim() ? "Billing street is required" : null),
      billingCity: (value, values) => (values.billingDifferent && !value.trim() ? "Billing city is required" : null),
    },
  })

  return (
    <Page
      page="checkout"
      title="Complex form with notes"
      description="Shipping and billing with a conditional section, a DD/MM/YYYY date, a city combobox, a multi-select and validation. Developer notes tell the agent the format and the condition."
    >
      <Card withBorder radius="md" padding="lg">
        <form
          data-agent-note="Delivery date is DD/MM/YYYY. The billing fields appear only after checking “Billing address is different”."
          onSubmit={form.onSubmit((values) => {
            placeShipment(values)
            form.reset()
          })}
        >
          <Stack>
            <Title order={4}>Shipping</Title>
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <TextInput label="Full name" withAsterisk {...form.getInputProps("fullName")} />
              <TextInput label="Phone" withAsterisk {...form.getInputProps("phone")} />
              <TextInput label="Street" withAsterisk {...form.getInputProps("street")} />
              <Autocomplete label="City" withAsterisk data={CITIES} {...form.getInputProps("city")} />
              <TextInput
                label="Delivery date"
                placeholder="DD/MM/YYYY"
                withAsterisk
                data-agent-note="Type the date as DD/MM/YYYY, for example 24/12/2026."
                {...form.getInputProps("deliveryDate")}
              />
              <MultiSelect label="Delivery options" data={OPTIONS} clearable {...form.getInputProps("options")} />
            </SimpleGrid>
            <Checkbox
              label="Billing address is different"
              data-agent-note="Check this to show Billing name, Billing street and Billing city. Leave it unchecked when billing goes to the shipping address."
              {...form.getInputProps("billingDifferent", { type: "checkbox" })}
            />
            {form.values.billingDifferent && (
              <>
                <Title order={4}>Billing</Title>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput label="Billing name" withAsterisk {...form.getInputProps("billingName")} />
                  <TextInput label="Billing street" withAsterisk {...form.getInputProps("billingStreet")} />
                  <TextInput label="Billing city" withAsterisk {...form.getInputProps("billingCity")} />
                </SimpleGrid>
              </>
            )}
            <Group justify="flex-end">
              <Button type="submit">Place order</Button>
            </Group>
          </Stack>
        </form>
      </Card>
      <Card withBorder radius="md" padding="md" bg="var(--mantine-color-gray-0)">
        <Text size="sm" fw={600} mb={4}>
          Placed orders
        </Text>
        {shipments.length === 0 && (
          <Text size="sm" c="dimmed">
            None yet.
          </Text>
        )}
        <Stack gap={4} data-testid="shipments">
          {shipments.map((shipment, index) => (
            <Text size="sm" key={index}>
              {shipment.fullName}, {shipment.phone}, {shipment.street}, {shipment.city} on {shipment.deliveryDate}
              {shipment.options.length ? ` (${shipment.options.join(", ")})` : ""}
              {shipment.billingDifferent ? ` · bill to ${shipment.billingName}, ${shipment.billingStreet}, ${shipment.billingCity}` : ""}
            </Text>
          ))}
        </Stack>
      </Card>
    </Page>
  )
}

export { Checkout }
