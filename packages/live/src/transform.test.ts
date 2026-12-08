import { describe, expect, it } from "vitest";
import { transformLive, type FoundFunction } from "./transform.ts";

function run(code: string, options: { appHooks?: string[]; appComponents?: string[]; appActions?: Record<string, string>; skip?: string[] } = {}) {
  const seen: FoundFunction[] = [];
  const result = transformLive({
    code,
    id: "/app/src/File.tsx",
    file: "src/File.tsx",
    appHooks: new Set(options.appHooks ?? []),
    appComponents: new Set(options.appComponents ?? []),
    appActions: new Map(Object.entries(options.appActions ?? {})),
    decide: (found) => {
      seen.push(found);
      return { instrument: !(options.skip ?? []).includes(found.name), screen: false };
    },
  });
  return { code: result?.code ?? null, seen, result };
}

describe("transformLive", () => {
  it("wraps a function component's body and keeps its name, params and hoisting", () => {
    const { code } = run(`export function Card({ title }: { title: string }) {\n  return <div className="card">{title}</div>;\n}`);
    expect(code).toContain(`export function Card({ title }: { title: string }) { return __liveC(__liveM0, arguments[0], () => {`);
    expect(code).toContain(`<div className="card" {...__liveP("div")}>`);
    expect(code).toMatch(/\}\);\}$/);
    expect(code).toContain(`import * as __liveReact from "react";`);
    expect(code).toContain(`"name":"Card","file":"src/File.tsx","line":1`);
  });

  it("wraps arrow components, also inside memo and forwardRef", () => {
    const { code } = run(
      [
        `const A = (props: P) => <span>{props.x}</span>;`,
        `const B = memo((props: P) => { return <b>{props.x}</b>; });`,
        `const C = forwardRef<HTMLInputElement, P>((props, ref) => <input ref={ref} />);`,
        `const D = React.memo(function D(props: P) { return <i />; });`,
      ].join("\n"),
    );
    expect(code).toContain(`const A = __liveW(__liveM0, (props: P) => <span {...__liveP("span")}>{props.x}</span>);`);
    expect(code).toContain(`const B = memo(__liveW(__liveM1, (props: P) => { return <b {...__liveP("b")}>{props.x}</b>; }));`);
    expect(code).toContain(`<input ref={__liveA(ref)} />`);
    expect(code).toContain(`function D(props: P) { return __liveC(__liveM3, arguments[0], () => { return <i {...__liveP("i")} />; });}`);
  });

  it("anchors every root of a fragment and of conditional returns, not nested functions", () => {
    const { code } = run(
      `function List({ items }: P) {\n  if (!items) return null;\n  const render = () => <em />;\n  return items.length ? (<>\n<h1>T</h1>\n{items.length > 3 && <p />}\n</>) : <Empty />;\n}`,
    );
    expect(code).toContain(`<h1 {...__liveP("h1")}>`);
    expect(code).toContain(`<p {...__liveP("p")} />`);
    expect(code).toContain(`<Empty {...__liveP(Empty)} />`);
    expect(code).toContain(`const render = () => <em />;`);
  });

  it("looks inside the app's own components for elements that will carry the ref", () => {
    const { code } = run(
      `export function Screen() {\n  return <><Header title="x" /><Panel action={<Button />}><Table.Root><Table.Row /></Table.Root></Panel></>;\n}`,
      { appComponents: ["Header", "Panel"] },
    );
    expect(code).toContain(`<Header title="x" {...__liveP(Header)} />`);
    expect(code).toContain(`<Panel action={<Button {...__liveP(Button)} />} {...__liveP(Panel)}>`);
    expect(code).toContain(`<Table.Root {...__liveP(Table.Root)}>`);
    expect(code).toContain(`<Table.Row />`);
  });

  it("passes through providers and fragments to the elements inside", () => {
    const { code } = run(`function App() {\n  return <Ctx.Provider value={1}><React.Fragment><main /></React.Fragment></Ctx.Provider>;\n}`);
    expect(code).toContain(`<Ctx.Provider value={1}>`);
    expect(code).toContain(`<main {...__liveP("main")} />`);
  });

  it("wraps the app's data hooks, records which ones a component calls, and keeps package hooks apart", () => {
    const { code, seen } = run(
      [
        `export function useLocal() { return useStore((s) => s.items); }`,
        `export const useArrow = (id: string) => useLocal().find((x) => x.id === id);`,
        `export function Screen() { const a = useLocal(); const b = useInvoices(); const c = useState(0); return <div />; }`,
      ].join("\n"),
      { appHooks: ["useInvoices"] },
    );
    expect(code).toContain(`export function useLocal() { return __liveH(__liveM0, arguments, () => { return useStore((s) => s.items); });}`);
    expect(code).toContain(`export const useArrow = __liveHW(__liveM1, (id: string) => useLocal().find((x) => x.id === id));`);
    expect(seen.find((found) => found.name === "Screen")!.hookCalls).toEqual(["useLocal", "useInvoices"]);
  });

  it("leaves a component the rule rejects untouched and skips files with nothing to do", () => {
    const { code } = run(`export function Badge({ label }: P) { return <span>{label}</span>; }`, { skip: ["Badge"] });
    expect(code).toBeNull();
    expect(run(`export const x = 1;\nconst y = () => 2;`).code).toBeNull();
    const helper = run(`export function helper(id: string, note = "") { return 2; }`).code!;
    expect(helper).toContain(`__liveS({"name":"helper","params":"id: string, note?","file":"src/File.tsx"});`);
    expect(helper).not.toMatch(/__liveC\(|__liveH\(/);
    expect(run(`export class Old extends Component { render() { return <div />; } }`).code).toBeNull();
  });

  it("keeps directives first and produces a source map", () => {
    const { code, result } = run(`"use client";\nexport function A() { return <div />; }`);
    expect(code!.startsWith(`"use client";\nimport * as __liveReact`)).toBe(true);
    expect(result!.map.mappings.length).toBeGreaterThan(0);
  });

  it("does not wrap async functions or generators", () => {
    expect(run(`export async function Page() { return <div />; }`).code).toBeNull();
    expect(run(`export function* useGen() { yield 1; }`).code).toBeNull();
  });

  it("records the app's own functions a component calls in handlers and effects as actions, not ones called while rendering", () => {
    const { code } = run(
      [
        `import { save as saveInvoice, select, remove, format } from "./store";`,
        `export function Screen({ id }: { id: string }) {`,
        `  useEffect(() => { select(id); }, [id]);`,
        `  async function handleSave() { await saveInvoice(id, {}); }`,
        `  return <form onSubmit={form.onSubmit(handleSave)}><b>{format(id)}</b><button onClick={remove} /></form>;`,
        `}`,
      ].join("\n"),
      { appActions: { saveInvoice: "src/store.ts", select: "src/store.ts", remove: "src/store.ts", format: "src/format.ts" } },
    );
    expect(code).toContain(`"actions":["remove","select","save"]`);
    expect(code).toContain(`__liveX({"kind":"action","name":"save","file":"src/store.ts"}, () => saveInvoice);`);
    expect(code).not.toContain(`"name":"format"`);
  });

  it("registers each data hook the file defines so rendered views can call it", () => {
    const { code } = run(`export function useInvoices() { return useStore(); }\nexport const useOne = (id: string) => useInvoices();`);
    expect(code).toContain(`__liveX({"kind":"hook","name":"useInvoices","file":"src/File.tsx"}, () => useInvoices);`);
    expect(code).toContain(`__liveX({"kind":"hook","name":"useOne","file":"src/File.tsx"}, () => useOne);`);
  });

  it("records the value of a package's hook where an app component calls it, but not React's or the app's own", () => {
    const { code, seen } = run(
      [
        `import { useState } from "react";`,
        `import { useListContext, useTheme } from "react-admin";`,
        `import { useItems } from "./hooks";`,
        `export function Title() {`,
        `  const [open] = useState(false);`,
        `  const { data } = useListContext<Review>();`,
        `  const items = useItems();`,
        `  const onClick = () => useTheme();`,
        `  return <h1 onClick={onClick}>{data.length}</h1>;`,
        `}`,
      ].join("\n"),
      { appHooks: ["useItems"] },
    );
    expect(seen[0].packageHookCalls).toEqual(["useListContext"]);
    expect(code).toContain(`const { data } = __liveU(__liveM1, useListContext<Review>());`);
    expect(code).toContain(`"kind":"hook","name":"useListContext","file":"src/File.tsx","line":6,"module":"react-admin"`);
    expect(code).toContain(`const [open] = useState(false);`);
    expect(code).toContain(`const items = useItems();`);
    expect(code).toContain(`const onClick = () => useTheme();`);
  });

  it("hands the module-level data a component reads to the runtime, read at render time", () => {
    const { code, seen } = run(
      [
        `import { orders, format } from "./data";`,
        `const CONTACTS = names.map((name) => ({ name }));`,
        `const LIMIT = 10;`,
        `export function Contacts() {`,
        `  const first = CONTACTS.slice(0, LIMIT);`,
        `  return <ul>{first.map((c) => <li key={c.name}>{format(c.name)} {orders.length}</li>)}</ul>;`,
        `}`,
      ].join("\n"),
      { appActions: { orders: "src/data.ts", format: "src/data.ts" } },
    );
    expect(seen[0].moduleData).toEqual(["CONTACTS"]);
    expect(code).toContain(`__liveM0.d = () => [["CONTACTS", CONTACTS], ["LIMIT", LIMIT], ["format", format], ["orders", orders]];`);
  });

  it("wraps the data props an app passes to a package's components, and leaves callbacks, literals and app components alone", () => {
    const { code } = run(
      [
        `import { Bar } from "react-chartjs-2";`,
        `import { Card } from "./Card";`,
        `export function Revenue({ rows }: { rows: Row[] }) {`,
        `  return <Card items={rows}><Bar data={chart(rows)} height={300} label="Revenue" onClick={() => {}} className={css} /></Card>;`,
        `}`,
      ].join("\n"),
      { appComponents: ["Card"] },
    );
    expect(code).toContain(`<Bar data={__liveL({"file":"src/File.tsx","line":4,"tag":"Bar","prop":"data","module":"react-chartjs-2"}, chart(rows))} height={300} label="Revenue" onClick={() => {}} className={css}`);
    expect(code).toContain(`<Card items={rows}`);
  });
});
