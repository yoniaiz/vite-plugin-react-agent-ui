import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createCodeReader } from "./index.ts";
import type { AppMap, Control, Screen } from "./types.ts";

const FIXTURES = path.resolve(import.meta.dirname, "../fixtures");
const TMP_PARENT = path.resolve(import.meta.dirname, "..");

const readers: { dispose(): void }[] = [];
const tmpDirs: string[] = [];

afterAll(() => {
  for (const reader of readers) reader.dispose();
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
});

function readFixture(name: string): AppMap {
  const reader = createCodeReader({ root: path.join(FIXTURES, name) });
  readers.push(reader);

  return reader.map();
}

function screen(map: AppMap, id: string): Screen {
  const found = map.screens.find((s) => s.id === id);
  if (!found) throw new Error(`no screen ${id}; have ${map.screens.map((s) => s.id).join(", ")}`);

  return found;
}

function allControls(s: Screen): Control[] {
  return s.controls;
}

function labels(s: Screen): string[] {
  return allControls(s).map((c) => `${c.kind}:${c.label ?? c.translation?.key ?? c.labelExpression}`);
}

describe("React Router route objects", () => {
  const map = readFixture("rr-objects");

  it("lists every screen with its full path, nesting and index routes", () => {
    expect(map.routers).toEqual(["react-router"]);
    expect(map.screens.map((s) => s.id).sort()).toEqual([
      "/",
      "/#AppLayout",
      "/*",
      "/projects/:projectId",
      "/reports",
      "/settings",
      "/settings#SettingsLayout",
      "/settings/billing",
      "/settings/notifications",
    ]);

    expect(screen(map, "/").index).toBe(true);
    expect(screen(map, "/").parent).toBe("/#AppLayout");
    expect(screen(map, "/settings").parent).toBe("/settings#SettingsLayout");
    expect(screen(map, "/settings#SettingsLayout").layout).toBe(true);
    expect(screen(map, "/settings/notifications").component?.name).toBe("Notifications");
    expect(map.unseen.routes).toEqual([]);
  });

  it("reads params and splats", () => {
    expect(screen(map, "/projects/:projectId").params).toEqual([{ name: "projectId" }]);
    expect(screen(map, "/*").params).toEqual([{ name: "*", splat: true }]);
  });

  it("follows lazy routes and React.lazy screens", () => {
    const reports = screen(map, "/reports");
    expect(reports.lazy).toBe(true);
    expect(reports.component?.name).toBe("Reports");
    expect(labels(reports)).toEqual(["select:Date range"]);
    expect(reports.headings.map((h) => h.text)).toEqual(["Reports"]);

    const billing = screen(map, "/settings/billing");
    expect(billing.lazy).toBe(true);
    expect(billing.component).toMatchObject({ name: "Billing", file: "src/pages/settings/Billing.tsx" });
    expect(labels(billing)).toEqual(["button:Change card"]);
  });

  it("reads forms and controls through the app's own components", () => {
    const profile = screen(map, "/settings");
    expect(profile.forms).toEqual([expect.objectContaining({ label: "Profile", controlCount: 3 })]);
    expect(labels(profile)).toEqual(["textbox:Display name", "textbox:Email", "button:Save profile"]);
    expect(profile.controls.every((c) => c.form === 0)).toBe(true);
    expect(profile.controls[0]).toMatchObject({ name: "displayName", loc: { file: "src/components/Field.tsx" } });

    const home = screen(map, "/");
    expect(labels(home)).toEqual(["textbox:Search projects", "link:p.name", "button:Upgrade plan"]);
    expect(home.components.map((c) => c.name)).toEqual(expect.arrayContaining(["Button", "SearchBox", "Link"]));

    const project = screen(map, "/projects/:projectId");
    expect(project.headings.map((h) => h.text)).toEqual(["Project {projectId}", "Members"]);
    expect(labels(project)).toEqual(["button:Archive project", "button:Invite member"]);
  });

  it("keeps a source location for each item", () => {
    const control = screen(map, "/settings/billing").controls[0]!;
    expect(control.loc).toEqual({ file: "src/pages/settings/Billing.tsx", line: 5, column: 7 });
  });

  it("records how each screen is reached", () => {
    const billing = screen(map, "/settings/billing");
    expect(billing.reach.path).toBe("/settings/billing");
    expect(billing.reach.links.map((l) => [l.from, l.via, l.text])).toEqual(
      expect.arrayContaining([
        ["/", "navigate", undefined],
        ["/settings#SettingsLayout", "link", "Billing"],
      ]),
    );

    const homeLinks = screen(map, "/").links;
    expect(homeLinks.find((l) => l.to === "/projects/${p.id}")?.target).toBe("/projects/:projectId");
    expect(screen(map, "/settings/notifications").reach.links.map((l) => l.from)).toEqual(
      expect.arrayContaining(["/#AppLayout", "/settings#SettingsLayout"]),
    );
  });

  it("reports what it cannot see: translations and data labels", () => {
    const notifications = screen(map, "/settings/notifications");
    expect(notifications.unseen.translated.map((t) => [t.key, t.fn])).toEqual([
      ["notifications.title", "Trans"],
      ["notifications.save", "t"],
    ]);
    expect(labels(notifications)).toEqual(["checkbox:Weekly digest", "button:notifications.save"]);
    expect(notifications.headings[0]!.translation).toMatchObject({ key: "notifications.title", fallback: "Notifications" });

    const nav = allControls(screen(map, "/#AppLayout")).find((c) => c.translation);
    expect(nav).toMatchObject({ kind: "link", translation: { key: "nav.notifications", fn: "t" } });

    expect(screen(map, "/").unseen.dynamic).toEqual([expect.objectContaining({ expression: "p.name", source: "data" })]);
    expect(map.unseen).toMatchObject({ translated: 3, dynamic: 2, unresolved: 0 });
    expect(map.note).toMatch(/approximate/);
  });

  it("records when the depth bound was hit", () => {
    const shallow = createCodeReader({ root: path.join(FIXTURES, "rr-objects"), maxDepth: 1 });
    readers.push(shallow);

    const profile = screen(shallow.map(), "/settings");
    expect(profile.unseen.depthLimit.map((d) => d.component)).toEqual(["Field", "Button"]);
    expect(labels(profile)).toEqual(["textbox:Email", "button:Save profile"]);
  });
});

describe("React Router JSX routes", () => {
  it("reads <Routes>, nested <Route>, params and descendant routes", () => {
    const map = readFixture("rr-jsx");

    expect(map.screens.map((s) => s.id).sort()).toEqual([
      "/",
      "/#Shell",
      "/admin",
      "/admin/*",
      "/admin/audit",
      "/login",
      "/users/:userId",
    ]);
    expect(screen(map, "/admin/audit").parent).toBe("/admin/*");
    expect(screen(map, "/users/:userId").params).toEqual([{ name: "userId" }]);
    expect(screen(map, "/admin/audit").reach.links).toEqual([expect.objectContaining({ from: "/#Shell", text: "Audit log" })]);
  });

  it("keeps a path that two router trees list as one screen with both", () => {
    const map = readFixture("rr-twins");

    expect(map.screens.map((s) => s.id).sort()).toEqual(["/rules", "/schedules"]);
    const schedules = screen(map, "/schedules");
    expect(schedules.headings.map((h) => h.text).sort()).toEqual(["Schedules", "Upcoming"]);
    expect(labels(schedules).sort()).toEqual(["button:Add new schedule", "button:Post today"]);
    expect(schedules.reach.links).toEqual([expect.objectContaining({ from: "/rules", text: "Schedules" })]);
  });

  it("guesses control kinds from package component names", () => {
    const login = screen(readFixture("rr-jsx"), "/login");

    expect(labels(login)).toEqual(["textbox:Username", "textbox:Password", "checkbox:Remember me", "button:Sign in"]);
    expect(login.components.find((c) => c.name === "TextField")).toEqual({ name: "TextField", module: "ui-kit", count: 2 });
  });

  it("reads createRoutesFromElements", () => {
    const map = readFixture("rr-elements");

    expect(map.screens.map((s) => s.path)).toEqual(["/", "/about"]);
    expect(screen(map, "/about").texts.map((t) => t.text)).toEqual(["About us"]);
  });
});

describe("TanStack Router, code-based", () => {
  const map = readFixture("tanstack-code");

  it("builds the tree from getParentRoute", () => {
    expect(map.routers).toEqual(["tanstack-router"]);
    expect(map.screens.map((s) => s.id).sort()).toEqual([
      "/",
      "/#AuthLayout",
      "/#Root",
      "/account",
      "/posts",
      "/posts#PostsLayout",
      "/posts/$postId",
      "/settings",
    ]);
    expect(screen(map, "/posts/$postId").parent).toBe("/posts#PostsLayout");
    expect(screen(map, "/account").parent).toBe("/#AuthLayout");
    expect(screen(map, "/posts").index).toBe(true);
  });

  it("reads params, lazy routes and navigate calls", () => {
    expect(screen(map, "/posts/$postId").params).toEqual([{ name: "postId" }]);

    const settings = screen(map, "/settings");
    expect(settings.lazy).toBe(true);
    expect(settings.component?.name).toBe("Settings");
    expect(labels(settings)).toEqual(["switch:Dark mode"]);

    expect(screen(map, "/posts").reach.links.map((l) => [l.from, l.via])).toEqual(
      expect.arrayContaining([["/posts/$postId", "navigate"]]),
    );
    expect(screen(map, "/posts/$postId").reach.links.map((l) => l.from)).toEqual(["/posts"]);
  });
});

describe("TanStack Router, file-based", () => {
  const map = readFixture("tanstack-file");

  it("reads routeTree.gen.ts and createFileRoute files", () => {
    expect(map.screens.map((s) => s.id).sort()).toEqual([
      "/",
      "/#AuthLayout",
      "/#RootLayout",
      "/about",
      "/posts",
      "/posts#Posts",
      "/posts/$postId",
      "/profile",
    ]);
    expect(screen(map, "/").index).toBe(true);
    expect(screen(map, "/posts").index).toBe(true);
    expect(screen(map, "/profile").parent).toBe("/#AuthLayout");
    expect(screen(map, "/posts/$postId").params).toEqual([{ name: "postId" }]);
    expect(labels(screen(map, "/posts/$postId"))).toEqual(["button:Delete post"]);
  });

  it("follows lazy file routes and translated headings", () => {
    const about = screen(map, "/about");
    expect(about.lazy).toBe(true);
    expect(about.headings.map((h) => h.text)).toEqual(["About us"]);

    const profile = screen(map, "/profile");
    expect(profile.headings[0]!.translation).toMatchObject({ key: "profile.title", fallback: "Your profile", fn: "t" });
    expect(profile.unseen.translated).toHaveLength(1);
  });
});

describe("statically known values and library controls", () => {
  const map = readFixture("static-values");

  it("expands const arrays mapped in markup into one control per item, with its section", () => {
    const notifications = screen(map, "/notifications");

    expect(notifications.controls.map((c) => [c.kind, c.label, c.section])).toEqual([
      ["switch", "Weekly digest", "Notifications > Email"],
      ["switch", "Invoice paid", "Notifications > Email"],
      ["switch", "Weekly digest", "Notifications > Slack"],
      ["switch", "Invoice paid", "Notifications > Slack"],
    ]);
    expect(notifications.unseen.dynamic).toEqual([]);
  });

  it("passes literal props from a parent into an app component", () => {
    const texts = screen(map, "/notifications").texts;

    expect(texts.find((t) => t.text === "Mute everything at night")?.section).toBe("Notifications > Quiet hours");
    expect(screen(map, "/notifications").headings.map((h) => h.text)).toEqual(["Notifications", "Email", "Slack", "Quiet hours"]);
  });

  it("reads imported constants", () => {
    const country = screen(map, "/profile").controls.find((c) => c.label === "Country");
    expect(country).toMatchObject({ kind: "select", options: ["France", "Japan"] });

    const team = screen(map, "/team");
    expect(team.controls.find((c) => c.kind === "radio")?.options).toEqual(["All", "Active", "Invited"]);
    expect(team.texts.map((t) => t.text)).toContain("Administrator");
  });

  it("guesses library inputs from component names and props", () => {
    expect(labels(screen(map, "/profile"))).toEqual([
      "textbox:Name",
      "textbox:Password",
      "textbox:Age",
      "textbox:Bio",
      "textbox:Birthday",
      "select:Country",
      "slider:Volume",
      "textbox:Accent color",
    ]);
    expect(labels(screen(map, "/team"))).toEqual([
      "tab:Members",
      "tab:Invites",
      "radio:undefined",
      "button:Member actions",
      "menuitem:Make admin",
      "menuitem:Remove from team",
    ]);
  });

  it("keeps runtime data as dynamic", () => {
    expect(screen(map, "/team").unseen.dynamic).toEqual([expect.objectContaining({ expression: "member.name", source: "data" })]);
  });
});

describe("labels beside their control, and filtered lists", () => {
  const map = readFixture("sibling-labels");

  it("pairs a label with its control when both sit in the same item or field wrapper", () => {
    expect(screen(map, "/settings").controls.map((c) => [c.kind, c.label])).toEqual([
      ["switch", "Communication emails"],
      ["switch", "Security emails"],
      ["radio", "Notify me about"],
      ["select", "Age group"],
      ["textbox", "Nickname"],
      ["switch", undefined],
      ["switch", undefined],
    ]);
  });

  it("lists every item of a filtered const list as a candidate", () => {
    expect(labels(screen(map, "/lists"))).toEqual(["checkbox:Recents", "checkbox:Home", "checkbox:Archive"]);
  });
});

describe("incremental update", () => {
  it("updates the map after a file edit without recreating the reader", () => {
    const dir = mkdtempSync(path.join(TMP_PARENT, ".test-tmp-"));
    tmpDirs.push(dir);
    cpSync(path.join(FIXTURES, "rr-objects"), path.join(dir, "rr-objects"), { recursive: true });
    cpSync(path.join(FIXTURES, "stubs"), path.join(dir, "stubs"), { recursive: true });

    const root = path.join(dir, "rr-objects");
    const reader = createCodeReader({ root });
    readers.push(reader);

    const before = reader.map();
    expect(labels(screen(before, "/settings/billing"))).toEqual(["button:Change card"]);

    const billing = path.join(root, "src/pages/settings/Billing.tsx");
    writeFileSync(
      billing,
      readFileSync(billing, "utf8").replace("<button>Change card</button>", "<button>Change card</button>\n      <button>Cancel plan</button>"),
    );

    const started = performance.now();
    const after = reader.update([billing]);
    const updateMs = performance.now() - started;

    expect(labels(screen(after, "/settings/billing"))).toEqual(["button:Change card", "button:Cancel plan"]);
    expect(after.stats.reusedFiles).toBeGreaterThan(0);
    expect(reader.map()).toBe(after);

    const routes = path.join(root, "src/routes.tsx");
    writeFileSync(routes, readFileSync(routes, "utf8").replace('{ path: "*",', '{ path: "help", element: <NotFound /> },\n      { path: "*",'));

    const withRoute = reader.update(["src/routes.tsx"]);
    expect(screen(withRoute, "/help").component?.name).toBe("NotFound");

    console.log(
      `initial: program ${before.stats.programMs} ms, extract ${before.stats.extractMs} ms; ` +
        `update: ${Math.round(updateMs)} ms total (program ${after.stats.programMs} ms, extract ${after.stats.extractMs} ms, ` +
        `${after.stats.reusedFiles} source files reused)`,
    );
    expect(updateMs).toBeLessThan(before.stats.programMs + before.stats.extractMs);
  });
});
