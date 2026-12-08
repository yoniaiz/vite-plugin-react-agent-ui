import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { liveTransform } from "./index.ts";
import { choose, propKind } from "./rule.ts";

const demo = fileURLToPath(new URL("../../../apps/demo", import.meta.url));

describe("the instrumentation rule", () => {
  it("classifies props by shape", () => {
    expect(propKind({ name: "status", type: "InvoiceStatus", values: ["paid", "open"] })).toBe("plain");
    expect(propKind({ name: "title", type: "string" })).toBe("plain");
    expect(propKind({ name: "action", type: "ReactNode | undefined" })).toBe("plain");
    expect(propKind({ name: "invoice", type: "InvoiceView" })).toBe("data");
    expect(propKind({ name: "rows", type: "Row[] | undefined" })).toBe("data");
    expect(propKind({ name: "onSelect", type: "(id: string) => void", callback: "(id: string) => void" })).toBe("callback");
    expect(propKind({ name: "children", type: "ReactNode" })).toBe("children");
  });

  it("instruments a component that reads module-level data", () => {
    expect(choose({ name: "Chart", file: "src/Chart.tsx", screen: false, callsAppHooks: [], readsModuleData: ["REVENUE"] })).toEqual({ instrument: true, reason: "reads module-level data: REVENUE" });
  });

  it("instruments a component that calls a package's hook", () => {
    const title = { name: "ReviewsTitle", file: "a", screen: false, callsAppHooks: [], callsPackageHooks: ["useListContext"] };
    expect(choose(title)).toEqual({ instrument: true, reason: "calls data hooks from packages: useListContext" });
  });

  it("keeps widely used components with only callbacks out, and rarely used ones in", () => {
    const button = { name: "Button", file: "a", screen: false, callsAppHooks: [], props: [{ name: "onClick", type: "() => void", callback: "() => void" }] };
    expect(choose({ ...button, files: 9 }).instrument).toBe(false);
    expect(choose({ ...button, files: 1 }).instrument).toBe(true);
  });

  it("on the demo, instruments screens, the components that hold data, and no presentational ones", async () => {
    const live = liveTransform();
    await build({
      configFile: false,
      root: demo,
      logLevel: "silent",
      plugins: [live, react()],
      build: { write: false },
    });
    const decisions = live.api.decisions().map(({ name, instrument, reason }) => `${instrument ? "yes" : "no "} ${name}: ${reason}`);
    console.log(decisions.join("\n"));

    const chosen = live.api.decisions().filter((item) => item.instrument).map((item) => item.name).sort();
    expect(chosen).toEqual([
      "AppLayout",
      "CustomersScreen",
      "DashboardScreen",
      "InvoiceDetailScreen",
      "InvoiceForm",
      "InvoicesScreen",
      "NewCustomerScreen",
      "NotFoundScreen",
      "NotificationSettings",
      "ProfileSettings",
      "SettingsLayout",
      "SupportChatScreen",
      "TeamSettings",
      "TransactionsScreen",
    ]);
    const skipped = live.api.decisions().filter((item) => !item.instrument).map((item) => item.name).sort();
    expect(skipped).toEqual(expect.arrayContaining(["PageHeader", "SectionCard", "StatusBadge"]));
  }, 120_000);
});
