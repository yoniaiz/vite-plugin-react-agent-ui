import { createLazyRoute } from "@tanstack/react-router";
import { Switch } from "ui-kit";

function Settings() {
  return (
    <div>
      <h1>Settings</h1>
      <Switch label="Dark mode" />
    </div>
  );
}

export const Route = createLazyRoute("/settings")({ component: Settings });
