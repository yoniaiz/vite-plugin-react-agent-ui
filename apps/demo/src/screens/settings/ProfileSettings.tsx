import { Button, Grid, Group, PasswordInput, Stack, TextInput } from "@mantine/core";
import { isEmail, isNotEmpty, useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useState } from "react";
import { SectionCard } from "../../components/SectionCard";
import { useProfile } from "../../data/hooks";
import { updateProfile } from "../../data/store";
import type { Profile } from "../../data/types";

const MIN_PASSWORD_LENGTH = 8;
const CARD_DIGITS = 16;

export function ProfileSettings() {
  const profile = useProfile();
  const [saving, setSaving] = useState(false);

  const form = useForm<Profile>({
    mode: "uncontrolled",
    initialValues: profile,
    validate: {
      name: isNotEmpty("Name is required"),
      email: isEmail("Enter a valid email address"),
      password: (value) =>
        value === "" || value.length >= MIN_PASSWORD_LENGTH
          ? null
          : `Use at least ${MIN_PASSWORD_LENGTH} characters`,
      cardNumber: (value) =>
        value.replace(/\s/g, "").length === CARD_DIGITS ? null : "Enter a 16-digit card number",
    },
  });

  async function handleSubmit(values: Profile) {
    setSaving(true);
    try {
      await updateProfile(values);
      notifications.show({ color: "teal", title: "Profile saved", message: "Your details were updated." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack>
        <SectionCard title="Personal details" description="Shown to your team and on invoices you send.">
          <Grid>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput label="Name" key={form.key("name")} {...form.getInputProps("name")} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput label="Email" type="email" key={form.key("email")} {...form.getInputProps("email")} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <PasswordInput
                label="Password"
                description="Leave empty to keep your current password."
                autoComplete="new-password"
                key={form.key("password")}
                {...form.getInputProps("password")}
              />
            </Grid.Col>
          </Grid>
        </SectionCard>

        <SectionCard title="Billing" description="The card your Tallyhouse subscription is charged to.">
          <Grid>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput
                label="Card number"
                inputMode="numeric"
                autoComplete="cc-number"
                key={form.key("cardNumber")}
                {...form.getInputProps("cardNumber")}
              />
            </Grid.Col>
          </Grid>
        </SectionCard>

        <Group justify="flex-end">
          <Button type="submit" loading={saving}>
            Save profile
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
