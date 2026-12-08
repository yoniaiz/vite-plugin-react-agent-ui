import { Stack, Switch } from "@mantine/core";
import { SectionCard } from "../../components/SectionCard";
import { useNotificationSettings } from "../../data/hooks";
import { setNotification } from "../../data/store";
import type { NotificationChannel, NotificationTopic } from "../../data/types";

const TOPICS: { topic: NotificationTopic; label: string; description: string }[] = [
  { topic: "weeklyDigest", label: "Weekly digest", description: "A Monday summary of invoices, payments and balances." },
  { topic: "deployFailures", label: "Deploy failures", description: "When a payment integration fails to deploy." },
  { topic: "invoicePaid", label: "Invoice paid", description: "Each time a customer pays an invoice." },
  { topic: "newCustomer", label: "New customer", description: "When someone on your team adds a customer." },
];

const CHANNELS: { channel: NotificationChannel; title: string; description: string }[] = [
  { channel: "email", title: "Email", description: "Sent to maya@tallyhouse.app" },
  { channel: "slack", title: "Slack", description: "Posted to #billing in the Acme workspace" },
];

export function NotificationSettings() {
  const settings = useNotificationSettings();

  return (
    <Stack>
      {CHANNELS.map(({ channel, title, description }) => (
        <SectionCard key={channel} title={title} description={description}>
          <Stack gap="md">
            {TOPICS.map(({ topic, label, description: topicDescription }) => (
              <Switch
                key={topic}
                label={label}
                description={topicDescription}
                checked={settings[channel][topic]}
                onChange={(event) => setNotification(channel, topic, event.currentTarget.checked)}
              />
            ))}
          </Stack>
        </SectionCard>
      ))}
    </Stack>
  );
}
