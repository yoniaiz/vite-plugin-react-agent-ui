import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { createCodeReader, type PropInfo, type Vocabulary, type VocabularyComponent } from "@agent-ui/code-reader";
import { checkMarkup, formatMessages, parseMarkup, type MarkupMessage, type MarkupTree } from "./index.ts";

const DEMO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../apps/demo");

function tree(source: string): MarkupTree {
  const result = parseMarkup(source);
  if ("errors" in result) throw new Error(formatMessages(result.errors));
  return result.tree;
}

function errors(source: string, vocabulary: Pick<Vocabulary, "components">): MarkupMessage[] {
  const result = checkMarkup(tree(source), vocabulary);
  return result.ok ? [] : result.errors;
}

function warnings(source: string, vocabulary: Pick<Vocabulary, "components">): MarkupMessage[] {
  return checkMarkup(tree(source), vocabulary).warnings;
}

function prop(name: string, type: string, extra: Partial<PropInfo> = {}): PropInfo {
  return { name, type, required: false, ...extra };
}

function component(name: string, extra: Partial<VocabularyComponent> = {}): VocabularyComponent {
  return {
    id: name,
    name,
    source: "package",
    module: "kit",
    count: 10,
    files: 3,
    props: [],
    htmlProps: 0,
    usage: { props: [], children: [], parents: [], usedWith: [] },
    examples: [],
    ...extra,
  };
}

const KIT: Pick<Vocabulary, "components"> = {
  components: [
    component("Panel", {
      htmlProps: 270,
      members: ["Panel.Header", "Panel.Body", "Panel.Footer"],
      props: [
        prop("title", "string", { required: true }),
        prop("tone", '"info" | "warning" | "danger"', { values: ["info", "warning", "danger"] }),
        prop("color", "string"),
        prop("children", "ReactNode", { required: true }),
      ],
      usage: {
        props: [{ name: "title", count: 10, values: [{ value: '"Revenue"', count: 4 }] }],
        children: [
          { name: "Panel.Header", count: 8 },
          { name: "Panel.Body", count: 10 },
        ],
        parents: [],
        usedWith: [],
      },
    }),
    component("Panel.Header", { family: "Panel", htmlProps: 270, usage: { props: [], children: [{ name: "text", count: 8 }], parents: [{ name: "Panel", count: 8 }], usedWith: [] } }),
    component("Panel.Body", { family: "Panel", htmlProps: 270, usage: { props: [], children: [{ name: "Metric", count: 6 }], parents: [{ name: "Panel", count: 10 }], usedWith: [] } }),
    component("Metric", {
      source: "app",
      file: "src/Metric.tsx",
      props: [
        prop("label", "string", { required: true }),
        prop("value", "number", { required: true }),
        prop("precision", "0 | 1 | 2", { values: [0, 1, 2] }),
        prop("compact", "boolean"),
      ],
      usage: {
        props: [
          { name: "label", count: 10, values: [{ value: "{…}", count: 10 }] },
          { name: "value", count: 10, values: [{ value: "{…}", count: 10 }] },
        ],
        children: [],
        parents: [{ name: "Panel.Body", count: 6 }],
        usedWith: [],
      },
    }),
    component("MetricGroup", { source: "app", file: "src/MetricGroup.tsx", props: [prop("children", "ReactNode")] }),
    component("Button", {
      id: "Button (kit)",
      htmlProps: 280,
      props: [prop("variant", '"solid" | "ghost"', { values: ["solid", "ghost"] }), prop("children", "ReactNode")],
    }),
    component("Button", {
      id: "Button (src/legacy/Button.tsx)",
      source: "app",
      file: "src/legacy/Button.tsx",
      count: 2,
      props: [prop("kind", '"primary" | "plain"', { values: ["primary", "plain"] }), prop("children", "ReactNode")],
    }),
  ],
};

describe("parseMarkup", () => {
  it("reads elements, fragments, text, expressions, .map, conditionals and compound members, with positions", () => {
    const source = [
      "<Panel title=\"Revenue\" tone={'info'} compact count={3} offset={-2} label={`Q1`} icon={<Icon />} {...rest}>",
      "  <Panel.Header>Last  30 days</Panel.Header>",
      "  {rows.map((row) => <Metric key={row.id} label={row.label} value={row.value} />)}",
      "  {loading ? <Spinner /> : null}",
      "  <>",
      "    <span>a</span>",
      "  </>",
      "  {/* a note */}",
      "</Panel>",
    ].join("\n");
    const [panel] = tree(source).roots;

    expect(panel.name).toBe("Panel");
    expect(panel.loc).toEqual({ line: 1, column: 1 });
    expect(panel.attributes.map((a) => (a.kind === "attribute" ? [a.name, a.value.kind === "literal" ? a.value.value : a.value.code] : ["...", a.code]))).toEqual([
      ["title", "Revenue"],
      ["tone", "info"],
      ["compact", true],
      ["count", 3],
      ["offset", -2],
      ["label", "Q1"],
      ["icon", "<Icon />"],
      ["...", "rest"],
    ]);
    const icon = panel.attributes[6];
    expect(icon.kind === "attribute" && icon.value.kind === "expression" && icon.value.elements[0].name).toBe("Icon");

    const [header, map, conditional, fragment] = panel.children;
    expect(header).toMatchObject({ kind: "element", name: "Panel.Header", loc: { line: 2, column: 3 } });
    expect(header.kind === "element" && header.children).toEqual([{ kind: "text", text: "Last 30 days", loc: { line: 2, column: 17 } }]);
    expect(map).toMatchObject({ kind: "expression", loc: { line: 3, column: 4 } });
    expect(map.kind === "expression" && map.elements.map((e) => [e.name, e.loc])).toEqual([["Metric", { line: 3, column: 22 }]]);
    expect(conditional.kind === "expression" && conditional.elements.map((e) => e.name)).toEqual(["Spinner"]);
    expect(fragment).toMatchObject({ kind: "element", name: null, loc: { line: 5, column: 3 } });
    expect(fragment.kind === "element" && fragment.children[0]).toMatchObject({ name: "span", intrinsic: true, loc: { line: 6, column: 5 } });
    expect(panel.children).toHaveLength(4);
  });

  it("lists names declared in the source, so local components and their parameters are known", () => {
    const { roots, locals } = tree(
      ["function Row({ item }) {", "  const Icon = item.icon;", "  return <li><Icon /> {item.label}</li>;", "}", "<ul><Row item={first} /></ul>"].join("\n"),
    );
    expect(locals).toEqual(["Row", "item", "Icon"]);
    expect(roots.map((r) => [r.name, r.loc.line])).toEqual([
      ["li", 3],
      ["ul", 5],
    ]);
  });

  it("reports a syntax error with its line and column", () => {
    expect(parseMarkup("<Panel>\n  <Metric label={>x</Metric>\n</Panel>")).toEqual({
      errors: [{ severity: "error", kind: "syntax", line: 2, column: 18, message: "Syntax error: Unexpected token." }],
    });
  });

  it("reports a closing tag that does not match", () => {
    expect(parseMarkup("<Panel title=\"a\">\n  <Panel.Body>x</Panel>\n</Panel>")).toEqual({
      errors: [
        {
          severity: "error",
          kind: "syntax",
          line: 2,
          column: 16,
          message: "Syntax error: </Panel> does not close <Panel.Body>, opened at 2:3. Close it with </Panel.Body>.",
        },
      ],
    });
  });
});

describe("checkMarkup with a hand-written vocabulary", () => {
  it("passes correct markup", () => {
    const source = [
      '<Panel title="Revenue" tone="warning" className="wide" onClick={open} data-id="1" aria-label="Revenue">',
      "  <Panel.Header>This month</Panel.Header>",
      "  <Panel.Body>",
      "    {metrics.map((m) => <Metric key={m.id} label={m.label} value={m.value} precision={1} compact />)}",
      "  </Panel.Body>",
      "  <Panel.Footer><Button variant=\"ghost\">More</Button></Panel.Footer>",
      "</Panel>",
    ].join("\n");
    expect(checkMarkup(tree(source), KIT)).toEqual({ ok: true, warnings: [] });
  });

  it("names the nearest real component for an unknown one, by edit distance", () => {
    expect(errors('<Metirc label="a" value={1} />', KIT)).toEqual([
      {
        severity: "error",
        kind: "unknown-component",
        line: 1,
        column: 1,
        component: "Metirc",
        message: 'Unknown component <Metirc>. Nearest in this app: Metric. Look one up with see_design({ text: "metirc" }).',
      },
    ]);
  });

  it("names the nearest real components for an unknown one, by shared words", () => {
    expect(errors("<MetricCard />", KIT).map((e) => e.message)).toEqual([
      'Unknown component <MetricCard>. Nearest in this app: Metric, MetricGroup. Look one up with see_design({ text: "metric card" }).',
    ]);
  });

  it("says so when no component has a similar name", () => {
    expect(errors("<Carousel />", KIT).map((e) => e.message)).toEqual([
      'Unknown component <Carousel>. No component in this app has a similar name. Look one up with see_design({ text: "carousel" }).',
    ]);
  });

  it("lists a family's members for an unknown member", () => {
    expect(errors('<Panel title="a"><Panel.Content>x</Panel.Content></Panel>', KIT).map((e) => e.message)).toEqual([
      'Unknown component <Panel.Content>: Panel has no member Content. Panel\'s members: Panel.Header, Panel.Body, Panel.Footer. see_design({ name: "Panel" }) shows how the app nests them.',
    ]);
  });

  it("names the nearest real prop for an unknown one", () => {
    expect(errors('<Panel title="a" colour="red">x</Panel>', KIT)).toEqual([
      {
        severity: "error",
        kind: "unknown-prop",
        line: 1,
        column: 18,
        component: "Panel",
        prop: "colour",
        message: '<Panel> has no prop "colour". Nearest: color. see_design({ name: "Panel" }) lists all.',
      },
    ]);
  });

  it("lists the props when none is near, and does not take HTML attributes on a component that has none", () => {
    expect(errors('<Metric label="a" value={1} className="x" />', KIT).map((e) => e.message)).toEqual([
      '<Metric> has no prop "className". Its props: label, value, precision, compact. see_design({ name: "Metric" }) lists all.',
    ]);
  });

  it("suggests className for class on a component", () => {
    expect(errors('<Panel title="a" class="x">x</Panel>', KIT).map((e) => e.message)).toEqual([
      '<Panel> has no prop "class". Nearest: className. see_design({ name: "Panel" }) lists all.',
    ]);
  });

  it("lists the allowed values for a value outside a literal union", () => {
    expect(errors('<Panel title="a" tone="error">x</Panel>', KIT)).toEqual([
      {
        severity: "error",
        kind: "value-not-allowed",
        line: 1,
        column: 23,
        component: "Panel",
        prop: "tone",
        message: '<Panel tone="error">: "error" is not allowed for tone. Allowed values: "info", "warning", "danger".',
      },
    ]);
    expect(errors('<Metric label="a" value={1} precision="1" />', KIT).map((e) => e.message)).toEqual([
      '<Metric precision="1">: "1" is not allowed for precision. Allowed values: {0}, {1}, {2}.',
    ]);
  });

  it("names a missing required prop with its type, and how the app writes it", () => {
    expect(errors("<Panel>x</Panel>", KIT)).toEqual([
      {
        severity: "error",
        kind: "missing-prop",
        line: 1,
        column: 1,
        component: "Panel",
        prop: "title",
        message: '<Panel> is missing the required prop title: string. The app writes it as title="Revenue".',
      },
    ]);
    expect(errors('<Metric label="a" />', KIT).map((e) => e.message)).toEqual(["<Metric> is missing the required prop value: number."]);
    expect(errors('<Panel title="a" />', KIT).map((e) => e.message)).toEqual([
      "<Panel> is missing the required prop children: ReactNode. Put content between <Panel> and </Panel>.",
    ]);
  });

  it("does not ask for required props when a spread may carry them", () => {
    expect(errors("<Metric {...props} />", KIT)).toEqual([]);
  });

  it("warns, without failing, about nesting the app never uses", () => {
    const result = checkMarkup(tree('<Panel title="a">\n  <Metric label="a" value={1} />\n  <Panel.Body><Panel.Header>x</Panel.Header></Panel.Body>\n</Panel>'), KIT);
    expect(result).toEqual({
      ok: true,
      warnings: [
        {
          severity: "warning",
          kind: "nesting",
          line: 2,
          column: 3,
          component: "Metric",
          message: "<Metric> inside <Panel> never happens in this app. Metric sits inside Panel.Body (6). Panel holds Panel.Body (10), Panel.Header (8).",
        },
        {
          severity: "warning",
          kind: "nesting",
          line: 3,
          column: 15,
          component: "Panel.Header",
          message: "<Panel.Header> inside <Panel.Body> never happens in this app. Panel.Header sits inside Panel (8). Panel.Body holds Metric (6).",
        },
      ],
    });
  });

  it("accepts a local function component and does not check its props", () => {
    const source = [
      "function Stat({ m }) {",
      "  return <Metric label={m.label} value={m.value} />;",
      "}",
      "",
      "function Summary({ metrics }) {",
      '  return <Panel title="Totals"><Panel.Body>{metrics.map((m) => <Stat key={m.id} m={m} anything="x" />)}</Panel.Body></Panel>;',
      "}",
    ].join("\n");
    expect(checkMarkup(tree(source), KIT)).toEqual({ ok: true, warnings: [] });
  });

  it("checks only obviously wrong attributes on HTML elements", () => {
    const source = '<div class="a" data-x="1" aria-label="b" custom-thing="c" onclick={f}>\n  <label for="x" tabindex="0" style="color: red">L</label>\n  <svg stroke-width="2" />\n</div>';
    expect(errors(source, KIT).map((e) => `${e.line}:${e.column} ${e.message}`)).toEqual([
      "1:6 <div> takes className, not class.",
      "1:59 <div> takes onClick, not onclick.",
      "2:10 <label> takes htmlFor, not for.",
      "2:18 <label> takes tabIndex, not tabindex.",
      '2:31 <label style="…">: style takes an object, as in style={{ marginTop: 8 }}.',
      "3:8 <svg> takes strokeWidth, not stroke-width.",
    ]);
  });

  it("accepts a name that matches any of several components with that name", () => {
    expect(errors('<Button kind="primary">a</Button>', KIT)).toEqual([]);
    expect(errors('<Button variant="solid">a</Button>', KIT)).toEqual([]);
    expect(errors('<Button variant="loud">a</Button>', KIT).map((e) => e.message)).toEqual([
      '<Button variant="loud">: "loud" is not allowed for variant. Allowed values: "solid", "ghost".',
    ]);
  });

  it("puts each error at its own line and column", () => {
    const source = ["<Panel", '  title="a"', '  tone="loud"', ">", "  <Panel.Body>", "    <Metirc />", '    <Metric label="b" value={2} size="xl" />', "  </Panel.Body>", "</Panel>"].join("\n");
    const result = checkMarkup(tree(source), KIT);
    expect(result.ok).toBe(false);
    expect(formatMessages(result.ok ? [] : result.errors)).toBe(
      [
        '3:8 error value-not-allowed: <Panel tone="loud">: "loud" is not allowed for tone. Allowed values: "info", "warning", "danger".',
        '6:5 error unknown-component: Unknown component <Metirc>. Nearest in this app: Metric. Look one up with see_design({ text: "metirc" }).',
        '7:33 error unknown-prop: <Metric> has no prop "size". Its props: label, value, precision, compact. see_design({ name: "Metric" }) lists all.',
      ].join("\n"),
    );
  });
});

describe("checkMarkup with the demo app's vocabulary", () => {
  let demo: Vocabulary;

  beforeAll(() => {
    const reader = createCodeReader({ root: DEMO_ROOT });
    demo = reader.vocabulary();
    reader.dispose();
  }, 60_000);

  it("passes a summary card made of the demo's own components", () => {
    const source = [
      "function InvoiceRow({ invoice }) {",
      "  return (",
      "    <Table.Tr>",
      "      <Table.Td>{invoice.number}</Table.Td>",
      "      <Table.Td><StatusBadge status={invoice.status} /></Table.Td>",
      '      <Table.Td ta="right">{invoice.total}</Table.Td>',
      "    </Table.Tr>",
      "  );",
      "}",
      "",
      "function Summary({ invoices, overdue }) {",
      "  return (",
      "    <SimpleGrid cols={2}>",
      '      <SectionCard title="Open invoices" description="Waiting for payment">',
      '        <Group justify="space-between">',
      '          <Text className="app-stat-value">{invoices.length}</Text>',
      '          <Badge color="orange" variant="light">{overdue} overdue</Badge>',
      "        </Group>",
      "      </SectionCard>",
      '      <SectionCard title="Latest" padded={false}>',
      '        <Table verticalSpacing="sm" highlightOnHover>',
      "          <Table.Tbody>",
      "            {invoices.map((invoice) => <InvoiceRow key={invoice.id} invoice={invoice} />)}",
      "          </Table.Tbody>",
      "        </Table>",
      "      </SectionCard>",
      '      {overdue > 0 ? <Text size="sm" c="dimmed">Follow up today</Text> : null}',
      "      <>",
      "        <Title order={3}>Next</Title>",
      '        <Button variant="default" onClick={() => {}}>Remind all</Button>',
      "      </>",
      "    </SimpleGrid>",
      "  );",
      "}",
    ].join("\n");
    expect(checkMarkup(tree(source), demo)).toEqual({ ok: true, warnings: [] });
  });

  it("returns each class of mistake with its message", () => {
    const source = [
      '<SectionCard description="This week">',
      '  <SectionCrad title="a">x</SectionCrad>',
      '  <Text colour="red">a</Text>',
      '  <StatusBadge status="late" />',
      '  <Title order="2">t</Title>',
      "  <Table.Row />",
      "</SectionCard>",
    ].join("\n");
    expect(formatMessages(errors(source, demo))).toBe(
      [
        '1:1 error missing-prop: <SectionCard> is missing the required prop title: string. The app writes it as title="Activity".',
        '2:3 error unknown-component: Unknown component <SectionCrad>. Nearest in this app: SectionCard, Card.Section, AppShell.Section. Look one up with see_design({ text: "section crad" }).',
        '3:9 error unknown-prop: <Text> has no prop "colour". Its props: size, lineClamp, truncate, inline, inherit, gradient, span, textWrap, children, renderRoot. see_design({ name: "Text" }) lists all.',
        '4:23 error value-not-allowed: <StatusBadge status="late">: "late" is not allowed for status. Allowed values: "paid", "open", "overdue".',
        '5:16 error value-not-allowed: <Title order="2">: "2" is not allowed for order. Allowed values: {1}, {2}, {3}, {4}, {5}, {6}.',
        "6:3 error unknown-component: Unknown component <Table.Row>: Table has no member Row. Table's members: Table.Td, Table.Th, Table.Tr, Table.Thead, Table.Tbody, Table.Tfoot, Table.Caption, Table.ScrollContainer, Table.DataRenderer. see_design({ name: \"Table\" }) shows how the app nests them.",
      ].join("\n"),
    );
  });

  it("warns about table nesting the app never uses, with what goes there", () => {
    const source = ['<SectionCard title="Latest">', "  <Table>", "    <Table.Tbody>", "      <Table.Td>x</Table.Td>", "    </Table.Tbody>", "    <Text>y</Text>", "  </Table>", "</SectionCard>"].join("\n");
    expect(formatMessages(warnings(source, demo))).toBe(
      [
        "4:7 warning nesting: <Table.Td> inside <Table.Tbody> never happens in this app. Table.Td sits inside Table.Tr (22). Table.Tbody holds Table.Tr (5).",
        "6:5 warning nesting: <Text> inside <Table> never happens in this app. Text sits inside Group (12), SectionCard (6), Table.Td (6). Table holds Table.Tbody (5), Table.Thead (4).",
      ].join("\n"),
    );
  });

  it("accepts members the library offers that the app does not use yet", () => {
    expect(errors('<SectionCard title="a"><Table><Table.Tfoot /></Table></SectionCard>', demo)).toEqual([]);
  });
});
