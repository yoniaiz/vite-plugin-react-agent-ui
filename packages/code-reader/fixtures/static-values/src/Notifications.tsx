import { Switch } from "ui-kit";
import { Panel } from "./Panel";

const TOPICS = [
  { topic: "weeklyDigest", label: "Weekly digest" },
  { topic: "invoicePaid", label: "Invoice paid" },
];

const CHANNELS: { channel: string; title: string }[] = [
  { channel: "email", title: "Email" },
  { channel: "slack", title: "Slack" },
];

export function Notifications() {
  return (
    <div>
      <h1>Notifications</h1>
      {CHANNELS.map(({ channel, title }) => (
        <Panel key={channel} title={title}>
          {TOPICS.map(({ topic, label }) => (
            <Switch key={topic} label={label} />
          ))}
        </Panel>
      ))}
      <Panel title="Quiet hours">
        <p>Mute everything at night</p>
      </Panel>
    </div>
  );
}
