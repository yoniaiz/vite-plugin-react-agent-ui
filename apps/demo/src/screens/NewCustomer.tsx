import { Alert, Button, Grid, Group, Select, TextInput } from "@mantine/core";
import { isEmail, isNotEmpty, useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { PageHeader } from "../components/PageHeader";
import { SectionCard } from "../components/SectionCard";
import { createCustomer } from "../data/store";
import type { NewCustomer } from "../data/types";

const COUNTRIES = [
  "Canada",
  "France",
  "Germany",
  "India",
  "Japan",
  "Mexico",
  "Nigeria",
  "Norway",
  "Sweden",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
];

export function NewCustomerScreen() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<NewCustomer>({
    mode: "uncontrolled",
    initialValues: { name: "", email: "", company: "", country: "" },
    validate: {
      company: isNotEmpty("Company name is required"),
      name: isNotEmpty("Contact name is required"),
      email: isEmail("Enter a valid email address"),
      country: isNotEmpty("Choose a country"),
    },
  });

  async function handleSubmit(values: NewCustomer) {
    setSaving(true);
    setError(null);
    try {
      const customer = await createCustomer(values);
      notifications.show({ color: "teal", title: "Customer created", message: `${customer.company} was added.` });
      navigate("/customers");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the customer");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="New customer" description="Add a company you want to send invoices to." />

      <SectionCard title="Customer details">
        <form onSubmit={form.onSubmit(handleSubmit)}>
          {error && (
            <Alert color="red" mb="md" title="Customer not created">
              {error}
            </Alert>
          )}
          <Grid>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput label="Company" withAsterisk key={form.key("company")} {...form.getInputProps("company")} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <Select
                label="Country"
                withAsterisk
                searchable
                data={COUNTRIES}
                key={form.key("country")}
                {...form.getInputProps("country")}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput label="Contact name" withAsterisk key={form.key("name")} {...form.getInputProps("name")} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput
                label="Email"
                type="email"
                withAsterisk
                key={form.key("email")}
                {...form.getInputProps("email")}
              />
            </Grid.Col>
          </Grid>
          <Group justify="flex-end" mt="lg">
            <Button variant="default" component={Link} to="/customers">
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create customer
            </Button>
          </Group>
        </form>
      </SectionCard>
    </>
  );
}
