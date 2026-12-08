import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { MOUNT_ID, transformMount } from "./transform.ts";

const demo = (file: string) => readFileSync(new URL(`../../../apps/demo/src/${file}`, import.meta.url), "utf8");
const marked = (file: string) => readFileSync(new URL(`../test/marked/${file}.txt`, import.meta.url), "utf8");

describe("routes strategy", () => {
  test("wraps the routes given to a data router and imports Outlet from the same module", () => {
    const result = transformMount(demo("router.tsx"), "/app/src/router.tsx", { strategies: ["routes"] })!;
    expect(result.placed).toEqual(["routes:16:createBrowserRouter"]);
    expect(result.code).toContain("createBrowserRouter(__agentUIRoutes([");
    expect(result.code).toMatch(/\], __agentUIOutlet\)\);\s*$/);
    expect(result.code).toContain(`import { __agentUIRoutes } from "${MOUNT_ID}";`);
    expect(result.code).toContain(`import { Outlet as __agentUIOutlet } from "react-router";`);
  });

  test("puts a mount beside <Routes> wherever it is written", () => {
    const code = `
import { BrowserRouter, Routes as R, Route } from "react-router-dom";
export function App() {
  return (
    <Theme>
      <BrowserRouter>
        <R>
          <Route path="/" element={<Home />} />
        </R>
      </BrowserRouter>
    </Theme>
  );
}
export const alone = <R />;`;
    const result = transformMount(code, "/app/src/App.tsx", { strategies: ["routes"] })!;
    expect(result.placed).toEqual(["routes:7:<Routes>", "routes:14:<Routes>"]);
    expect(result.code).toContain(`{__agentUIWithMount(<R>`);
    expect(result.code).toContain(`</R>, "routes")}`);
    expect(result.code).toContain(`export const alone = __agentUIWithMount(<R />, "routes");`);
  });

  test("wraps useRoutes and namespace imports", () => {
    const code = `
import * as RR from "react-router";
const router = RR.createHashRouter(routes);
function App() { return RR.useRoutes(routes); }`;
    const result = transformMount(code, "/app/src/app.ts", { strategies: ["routes"] })!;
    expect(result.code).toContain("RR.createHashRouter(__agentUIRoutes(routes, __agentUIOutlet))");
    expect(result.code).toContain(`return __agentUIWithMount(RR.useRoutes(routes), "routes");`);
  });

  test("leaves files alone that only share a name with the router", () => {
    const code = `import { Routes } from "./my-routes";\nexport const x = <Routes />;\nconst createBrowserRouter = () => 1;\ncreateBrowserRouter([]);`;
    expect(transformMount(code, "/app/src/x.tsx")).toBeNull();
  });
});

describe("render strategy", () => {
  test("puts the mount inside the deepest wrapper of what the app renders", () => {
    const result = transformMount(demo("main.tsx"), "/app/src/main.tsx", { strategies: ["render"] })!;
    expect(result.placed).toEqual(["render:16:inside MantineProvider"]);
    expect(result.code).toContain(`<RouterProvider router={router} />\n    {__agentUIMountElement("render")}</MantineProvider>`);
  });

  test("keeps the mount out of <Routes> written straight in render, and wraps those routes too", () => {
    const code = [
      `import { createRoot } from "react-dom/client";`,
      `import { BrowserRouter, Route, Routes } from "react-router";`,
      `createRoot(root).render(<BrowserRouter><Routes><Route path="/" element={<Home />} /></Routes></BrowserRouter>);`,
    ].join("\n");
    const result = transformMount(code, "/app/src/main.tsx")!;
    expect(result.placed).toEqual(["render:3:inside BrowserRouter", "routes:3:<Routes>"]);
    expect(result.code).toContain(`</Routes>, "routes")}{__agentUIMountElement("render")}</BrowserRouter>`);
  });

  test("stops at a component it cannot see into, and wraps what is not JSX", () => {
    const inside = transformMount(
      `import { createRoot } from "react-dom/client";\ncreateRoot(el).render(<StrictMode><App /></StrictMode>);`,
      "/a/main.tsx",
      { strategies: ["render"] },
    )!;
    expect(inside.code).toContain(`<StrictMode><App />{__agentUIMountElement("render")}</StrictMode>`);

    const beside = transformMount(
      `import { createRoot } from "react-dom/client";\nconst root = createRoot(el);\nroot.render(createElement(App));`,
      "/a/main.ts",
      { strategies: ["render"] },
    )!;
    expect(beside.code).toContain(`root.render(__agentUIWithMount(createElement(App), "render"));`);
  });

  test("render-wrap puts the mount beside everything the app renders", () => {
    const result = transformMount(demo("main.tsx"), "/app/src/main.tsx", { strategies: ["render-wrap"] })!;
    expect(result.placed).toEqual(["render:16:beside"]);
    expect(result.code).toMatch(/\.render\(\s*__agentUIWithMount\(<StrictMode>/);
  });

  test("ignores render calls in files that do not create a root", () => {
    expect(transformMount(`import { createPortal } from "react-dom";\nthing.render(<A />);`, "/a/x.tsx")).toBeNull();
  });
});

describe("marked surfaces", () => {
  test("an empty div with data-agent-surface becomes the surface mount, keeping every attribute", () => {
    const result = transformMount(marked("Dashboard.tsx"), "/app/src/screens/Dashboard.tsx")!;
    expect(result.placed).toEqual(["surface:124:<div>"]);
    expect(result.code).toContain(`<__AgentUISurface data-agent-surface="dashboard" />`);
    expect(result.code).toContain(`import { __AgentUISurface } from "${MOUNT_ID}";`);
  });

  test("a name given as an expression, inside a library's children, is kept as written", () => {
    const result = transformMount(marked("SupportChat.tsx"), "/app/src/screens/SupportChat.tsx")!;
    expect(result.placed).toEqual(["surface:43:<div>"]);
    expect(result.code).toContain("<__AgentUISurface data-agent-surface={`message ${message.id}`} />");
  });

  test("another tag keeps its tag, an element with children is left alone, and so is a component", () => {
    const code = `
export function A() {
  return (
    <>
      <section data-agent-surface="side" className="x"></section>
      <div data-agent-surface="full"><p>taken</p></div>
      <Card data-agent-surface="card" />
    </>
  );
}`;
    const result = transformMount(code, "/app/src/A.tsx")!;
    expect(result.placed).toEqual(["surface:5:<section>"]);
    expect(result.code).toContain(`<__AgentUISurface __as="section" data-agent-surface="side" className="x"></__AgentUISurface>`);
    expect(result.code).toContain(`<div data-agent-surface="full"><p>taken</p></div>`);
    expect(result.code).toContain(`<Card data-agent-surface="card" />`);
  });

  test("a file without a marked element is left alone", () => {
    expect(transformMount(`export const a = <div data-agent-hidden />;`, "/app/src/a.tsx")).toBeNull();
  });
});
