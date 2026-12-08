// @vitest-environment happy-dom
import { act, createElement, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { createBox, type Box } from "./index.ts";

let container: HTMLElement;
let root: Root;
const boxes: Box[] = [];

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  boxes.splice(0).forEach((box) => box.dispose());
});

async function boxWith(capabilities: Record<string, unknown>) {
  const box = await createBox({ capabilities });
  boxes.push(box);
  return box;
}

function mount(node: ReactNode) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(node));
}

function Badge({ tone, children }: { tone: string; children?: ReactNode }) {
  return createElement("span", { className: `badge ${tone}` }, children);
}

describe("components defined in the box", () => {
  test("a JSX component with useState renders on the host and its handler runs in the box", async () => {
    const seen: number[] = [];
    const box = await boxWith({ useState, report: (n: number) => seen.push(n) });
    const defined = box.defineComponent<{ label: string }>(`
      function Counter({ label }) {
        const [count, setCount] = useState(0);
        const next = () => {
          report(count + 1);
          setCount(count + 1);
        };
        return (
          <button onClick={next}>
            {label}: {count}
          </button>
        );
      }
    `);
    if ("error" in defined) throw new Error(defined.error.message);
    mount(createElement(defined.value, { label: "Clicks" }));

    const button = container.querySelector("button")!;
    expect(button.textContent).toBe("Clicks: 0");
    act(() => button.click());
    act(() => button.click());
    expect(button.textContent).toBe("Clicks: 2");
    expect(seen).toEqual([1, 2]);
  });

  test("functional updates, nested box components, fragments, lists and a host component", async () => {
    const box = await boxWith({ useState, Badge });
    const defined = box.defineComponent(`
      function Item({ name, done }) {
        return <li>{name} {done ? <Badge tone="good">done</Badge> : null}</li>;
      }

      export default function TodoList() {
        const [items, setItems] = useState([{ name: "Write", done: false }, { name: "Ship", done: false }]);
        const finishAll = () => setItems((current) => current.map((item) => ({ ...item, done: true })));
        return (
          <>
            <ul>{items.map((item) => <Item key={item.name} {...item} />)}</ul>
            <button onClick={finishAll}>Finish all</button>
          </>
        );
      }
    `);
    if ("error" in defined) throw new Error(defined.error.message);
    mount(createElement(defined.value));

    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(container.querySelectorAll(".badge")).toHaveLength(0);
    act(() => container.querySelector("button")!.click());
    expect([...container.querySelectorAll(".badge.good")].map((node) => node.textContent)).toEqual(["done", "done"]);
  });

  test("an input handler reads the event value inside the box", async () => {
    const box = await boxWith({ useState });
    const defined = box.defineComponent(`
      function Search() {
        const [query, setQuery] = useState("");
        return (
          <label>
            Search
            <input value={query} onChange={(event) => setQuery(event.target.value.toUpperCase())} />
            <output>{query}</output>
          </label>
        );
      }
    `);
    if ("error" in defined) throw new Error(defined.error.message);
    mount(createElement(defined.value));

    const input = container.querySelector("input")!;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!;
      setter.call(input, "inbox");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.querySelector("output")!.textContent).toBe("INBOX");
  });

  test("an async handler awaits a handed-in action", async () => {
    const pressed: string[] = [];
    const box = await boxWith({
      useState,
      press: async (name: string) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        pressed.push(name);
        return "ok";
      },
    });
    const defined = box.defineComponent(`
      function Archive() {
        const [status, setStatus] = useState("idle");
        const archive = async () => {
          setStatus("working");
          const result = await press("Archive");
          setStatus("archived " + result);
        };
        return <button onClick={archive}>{status}</button>;
      }
    `);
    if ("error" in defined) throw new Error(defined.error.message);
    mount(createElement(defined.value));

    const button = container.querySelector("button")!;
    await act(async () => {
      button.click();
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    expect(pressed).toEqual(["Archive"]);
    expect(button.textContent).toBe("archived ok");
  });

  test("host children passed in are rendered by the box component", async () => {
    const box = await boxWith({});
    const defined = box.defineComponent<{ children?: ReactNode }>(`
      const Card = ({ children }) => <section className="card">{children}</section>;
    `);
    if ("error" in defined) throw new Error(defined.error.message);
    mount(createElement(defined.value, null, createElement("strong", null, "from the host")));
    expect(container.querySelector("section.card strong")!.textContent).toBe("from the host");
  });
});

describe("component errors name the line", () => {
  test("a JSX syntax error", async () => {
    const box = await boxWith({});
    expect(box.defineComponent(`function Broken() {\n  return <div>;\n}`)).toEqual({
      error: { message: "SyntaxError: Unterminated JSX contents (2:15)", line: 2 },
    });
  });

  test("a runtime error while rendering", async () => {
    const box = await boxWith({});
    const defined = box.defineComponent(`function Broken({ user }) {\n  const name = user.name;\n  return <p>{name}</p>;\n}`);
    if ("error" in defined) throw new Error(defined.error.message);
    let caught: unknown;
    try {
      (defined.value as (props: object) => unknown)({});
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({ message: "TypeError: cannot read property 'name' of undefined", line: 2 });
  });

  test("source without a component", async () => {
    const box = await boxWith({});
    expect(box.defineComponent(`const answer = 42;`)).toMatchObject({ error: { message: expect.stringContaining("No component found") } });
  });

  test("an endless render loop is stopped by the budget", async () => {
    const box = await boxWith({});
    const defined = box.defineComponent(`function Spin() {\n  while (true) {}\n}`);
    if ("error" in defined) throw new Error(defined.error.message);
    expect(() => (defined.value as (props: object) => unknown)({})).toThrow("Step budget exceeded");
  });
});
