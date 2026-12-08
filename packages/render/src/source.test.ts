import { parseMarkup } from "@agent-ui/markup";
import { describe, expect, test } from "vitest";
import { checkedText, prepareSource } from "./source.ts";

const create = ((type: unknown, props: object) => ({ type, props })) as never;

function tree(source: string) {
  const parsed = parseMarkup(source);
  if ("errors" in parsed) throw new Error(parsed.errors[0].message);
  return parsed.tree;
}

const Table = Object.assign(() => null, { Tr: () => null, Td: () => null });
const table = { Table, Text: () => null, Link: () => null, Unused: () => null };

describe("prepareSource", () => {
  test("wraps plain markup in a component and keeps its line numbers", () => {
    const source = `<Text>a</Text>\n<Text>b</Text>`;
    const prepared = prepareSource(source, tree(checkedText(source)), table, create);
    expect(prepared.code.split("\n")[1]).toBe("<Text>b</Text>");
    expect(prepared.code.startsWith("function AssistantView() { return (<><Text>a</Text>")).toBe(true);
    expect(Object.keys(prepared.capabilities)).toEqual(["Text"]);
  });

  test("hands in only the components the source names, members included, and wires the members after the source", () => {
    const source = `function Rows({ items }) {\n  return <Table><Table.Tr><Table.Td component={Link}>{items.length}</Table.Td></Table.Tr></Table>;\n}`;
    const prepared = prepareSource(source, tree(source), table, create);
    expect(Object.keys(prepared.capabilities).sort()).toEqual(["Link", "Table", "__agentUIMember0", "__agentUIMember1"]);
    expect(prepared.code.split("\n")).toHaveLength(4);
    expect(prepared.code.split("\n")[3]).toBe("Table.Tr = __agentUIMember0; Table.Td = __agentUIMember1;");
    expect(prepared.missing).toEqual([]);
  });

  test("lists components that are not in the table, but not local ones", () => {
    const source = `function Card() { return <Panel><Text>x</Text></Panel>; }\nfunction View() { return <Card />; }`;
    const prepared = prepareSource(source, tree(source), table, create);
    expect(prepared.missing).toEqual([{ name: "Panel", line: 1, column: 26 }]);
  });
});
