import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createCodeReader, estimateTokens } from "./index.ts";
import type { CodeReader, CodeReaderOptions, PropInfo, Vocabulary, VocabularyComponent } from "./types.ts";

const FIXTURES = path.resolve(import.meta.dirname, "../fixtures");
const DEMO = path.resolve(import.meta.dirname, "../../../apps/demo");
const TMP_PARENT = path.resolve(import.meta.dirname, "..");
const TOKEN_LIMIT = 2_500;

const readers: CodeReader[] = [];
const tmpDirs: string[] = [];

afterAll(() => {
  for (const reader of readers) reader.dispose();
  for (const dir of tmpDirs) rmSync(dir, { recursive: true, force: true });
});

function reader(root: string, options: Omit<CodeReaderOptions, "root"> = {}): CodeReader {
  const created = createCodeReader({ root, ...options });
  readers.push(created);

  return created;
}

function component(vocabulary: Vocabulary, id: string): VocabularyComponent {
  const found = vocabulary.components.find((c) => c.id === id);
  if (!found) throw new Error(`no component ${id}; have ${vocabulary.components.map((c) => c.id).join(", ")}`);

  return found;
}

function prop(c: VocabularyComponent, name: string): PropInfo {
  const found = c.props.find((p) => p.name === name);
  if (!found) throw new Error(`${c.id} has no prop ${name}; have ${c.props.map((p) => p.name).join(", ")}`);

  return found;
}

function expectCopiedFromSource(root: string, c: VocabularyComponent) {
  expect(c.examples.length).toBeGreaterThan(0);

  for (const example of c.examples) {
    const source = readFileSync(path.join(root, example.loc.file), "utf8");
    const line = source.split("\n")[example.loc.line - 1];
    const tag = example.code.match(/^<([\w.]+)/)?.[1];
    expect(tag).toBeTruthy();
    expect(line.slice(example.loc.column - 1)).toMatch(new RegExp(`^<${tag!.replace(".", "\\.")}\\b`));

    for (const literal of example.code.match(/"[^"…\n]*"/g) ?? []) expect(source).toContain(literal);
  }
}

describe("vocabulary from the app's own code", () => {
  const root = path.join(FIXTURES, "vocab");
  const r = reader(root);
  const v = r.vocabulary();

  it("reads components written as named functions, arrow functions, memo, forwardRef and default exports", () => {
    for (const [id, file] of [
      ["Panel", "src/components/Panel.tsx"],
      ["Tag", "src/components/Tag.tsx"],
      ["Avatar", "src/components/Avatar.tsx"],
      ["SearchInput", "src/components/SearchInput.tsx"],
      ["Toolbar", "src/components/Toolbar.tsx"],
    ]) {
      expect(component(v, id)).toMatchObject({ source: "app", file });
    }

    expect(component(v, "Avatar").props.map((p) => p.name)).toEqual(["name", "size"]);
    expect(component(v, "SearchInput").props.map((p) => p.name)).toEqual(["placeholder", "onSearch"]);
    expect(prop(component(v, "Toolbar"), "children")).toMatchObject({ required: true, type: "ReactNode" });
  });

  it("reads literal unions, optional props and defaults from the types", () => {
    const panel = component(v, "Panel");
    expect(prop(panel, "title")).toMatchObject({ type: "string", required: true });
    expect(prop(panel, "tone")).toMatchObject({ required: false, values: ["info", "warning", "danger"], default: '"info"' });
    expect(prop(component(v, "Tag"), "color")).toMatchObject({ values: ["gray", "green", "red"], default: '"gray"' });
    expect(prop(component(v, "Avatar"), "size")).toMatchObject({ type: "number", required: false });
  });

  it("reads callback signatures", () => {
    expect(prop(component(v, "Panel"), "onClose").callback).toBe('(reason: "button" | "escape"): void');
    expect(prop(component(v, "SearchInput"), "onSearch")).toMatchObject({ required: true, callback: "(query: string): void" });
  });

  it("reads doc comments on props and components", () => {
    const panel = component(v, "Panel");
    expect(panel.description).toBe("A titled box that groups related content.");
    expect(prop(panel, "title").doc).toBe("Shown in the panel header.");

    const button = component(v, "Button (design-kit)");
    expect(prop(button, "variant").doc).toBe("Visual style of the button.");
    expect(prop(button, "size")).toMatchObject({ doc: "Height and padding.", default: '"md"', values: ["sm", "md", "lg"], openValues: true });
  });

  it("lists a component from a package with its props, and counts HTML attributes apart", () => {
    const button = component(v, "Button (design-kit)");
    expect(button).toMatchObject({ source: "package", module: "design-kit", count: 3, files: 2 });
    expect(button.props.map((p) => p.name)).toEqual(["variant", "size", "disabled", "onClick", "children"]);
    expect(prop(button, "onClick").callback).toBe("(event: { clientX: number; }): void");
    expect(button.htmlProps).toBe(0);

    const card = component(v, "Card");
    expect(card.props.map((p) => p.name).slice(0, 2)).toEqual(["padding", "withBorder"]);
    expect(card.htmlProps).toBeGreaterThan(100);
    expect(card.members).toEqual(["Card.Section", "Card.Title", "Card.Footer"]);
  });

  it("names a package component by its export even where the app renames the import", () => {
    expect(v.components.map((c) => c.id)).not.toContain("KitButton");
    expect(component(v, "Button (design-kit)").examples.map((e) => e.code)).toContain('<KitButton variant="light">Save</KitButton>');
  });

  it("records how the app uses each component: props, values, children and neighbours", () => {
    const tag = component(v, "Tag");
    expect(tag.usage.props).toEqual([
      { name: "label", count: 3, values: [{ value: '"Beta"', count: 1 }, { value: '"Pro"', count: 1 }, { value: "{…}", count: 1 }] },
      { name: "color", count: 2, values: [{ value: '"green"', count: 2 }] },
    ]);
    expect(component(v, "Toolbar").usage.children).toEqual([
      { name: "Button (design-kit)", count: 1 },
      { name: "SearchInput", count: 1 },
    ]);
    expect(component(v, "Button (design-kit)").usage.children).toEqual([{ name: "text", count: 3 }]);
    expect(component(v, "Panel").usage.usedWith.map((r) => r.name)).toEqual(expect.arrayContaining(["Card", "Tag", "Table"]));
  });

  it("records compound nesting from real usage", () => {
    expect(component(v, "Card.Section")).toMatchObject({ family: "Card", usage: { parents: [{ name: "Card", count: 3 }] } });
    expect(component(v, "Card.Title").usage.parents).toEqual([{ name: "Card.Section", count: 2 }]);
    expect(component(v, "Table.Tr").usage.parents).toEqual([
      { name: "Table.Tbody", count: 1 },
      { name: "Table.Thead", count: 1 },
    ]);
    expect(component(v, "Table.Td").usage.children).toEqual([
      { name: "Avatar", count: 1 },
      { name: "Tag", count: 1 },
    ]);

    const detail = r.designDetail("Card.Title");
    expect(detail).toContain("## Family Card, nesting as the app writes it");
    expect(detail).toContain("Card.Section · 3 uses · inside Card 3 · holds Card.Title 2, Tag 2");
    expect(detail).toContain("Card.Title · 2 uses · inside Card.Section 2 · holds text 2");
    expect(detail).toContain("available, not used by the app: Card.Footer");
  });

  it("ranks by usage and keeps examples copied from the source", () => {
    const counts = v.components.map((c) => c.count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));

    for (const c of v.components) expectCopiedFromSource(root, c);
    expect(component(v, "Tag").examples[0].code).toBe('<Tag label="Pro" color="green" />');
  });

  it("marks route screens and leaves them out of the first answer", () => {
    expect(component(v, "Home").screen).toBe(true);
    expect(r.design()).not.toMatch(/^Home ·/m);
  });

  it("reads tokens from the app's CSS with selector, value and uses, and the theme from code", () => {
    const css = v.tokens.filter((t) => t.source === "css");
    expect(css.map((t) => [t.name, t.value, t.selector, t.uses])).toEqual([
      ["--brand", "#1f6feb", ":root", 1],
      ["--space-2", "8px", ":root", 1],
      ["--font-body", '"Inter", sans-serif', ":root", 0],
      ["--brand", "#58a6ff", '[data-theme="dark"]', 1],
      ["--motion", "0ms", "@media (prefers-reduced-motion: reduce) :root", 0],
    ]);
    expect(css[0]).toMatchObject({ file: "src/styles/tokens.css", line: 3 });
    expect(v.libraryVariables).toEqual([{ name: "--kit-border", count: 1 }]);

    const theme = v.tokens.filter((t) => t.source === "theme").map((t) => [t.name, t.value]);
    expect(theme).toEqual([
      ["primaryColor", '"brand"'],
      ["radius.sm", "4"],
      ["radius.md", "8"],
      ["shades", '["#e7f0ff","#c4dafe","#9cc1fd","#6fa5fb","#1f6feb"]'],
    ]);
  });

  it("includes the design document as rules", () => {
    expect(v.designDocument).toMatchObject({ file: "DESIGN.md", truncated: false });
    const answer = r.design();
    expect(answer).toContain("## Rules, from DESIGN.md\n# Design rules\n\n- Every panel is a `Panel` with a title.");
    expect(r.designDetail("DESIGN.md")).toContain("Use the brand colour only for the main action on a screen.");
  });

  it("searches names, props, doc comments and example text", () => {
    expect(r.designSearch("something for a table")).toMatch(/^# Design search: "something for a table"\n\nTable · design-kit/);
    expect(r.designSearch("colour of the left edge")).toContain("Panel · app");
    expect(r.designSearch("invite")).toContain("Button (design-kit) · design-kit");
    expect(r.designSearch("brand token")).toContain("--brand: #1f6feb");
    expect(r.designSearch("zzz")).toContain("No component matches.");
  });
});

describe("duplicates and exclude", () => {
  const root = path.join(FIXTURES, "vocab");

  it("keeps an app component that shares a name with a package one as its own entry", () => {
    const v = reader(path.join(FIXTURES, "vocab"), { designDoc: false }).vocabulary();
    const buttons = v.components.filter((c) => c.name === "Button");
    expect(buttons.map((c) => [c.id, c.source, c.count])).toEqual([
      ["Button (design-kit)", "package", 3],
      ["Button (src/legacy/Button.tsx)", "app", 1],
    ]);
  });

  it("removes an excluded folder's components from every answer", () => {
    const r = reader(root, { exclude: ["src/legacy"] });
    const v = r.vocabulary();

    expect(v.components.filter((c) => c.name === "Button").map((c) => c.id)).toEqual(["Button"]);
    expect(v.components.some((c) => c.file?.startsWith("src/legacy/"))).toBe(false);
    expect(r.design()).not.toContain("legacy");
    expect(r.designSearch("old button")).not.toContain("legacy");
    expect(r.designDetail("Button")).not.toContain("legacy");
    expect(r.designDetail("Button")).toMatch(/^# Button\nfrom design-kit/);
  });
});

describe("polymorphic components", () => {
  const v = reader(path.join(FIXTURES, "polymorphic")).vocabulary();

  it("reads props from a use without component=, so the target's props are not listed", () => {
    const action = component(v, "Action");
    expect(action.props.map((p) => p.name)).toEqual(["variant", "loading", "children", "component"]);
    expect(prop(action, "variant").values).toEqual(["solid", "ghost"]);
  });

  it("leaves out the component= or as= target's props when every use has one", () => {
    const chip = component(v, "Chip");
    expect(chip.props.map((p) => [p.name, p.required])).toEqual([
      ["label", true],
      ["tone", false],
      ["component", false],
    ]);
    expect(component(v, "Tile").props.map((p) => [p.name, p.required])).toEqual([
      ["title", true],
      ["children", false],
      ["as", false],
    ]);
  });

  it("still records the target's props the app passes", () => {
    expect(component(v, "Chip").usage.props.map((p) => p.name)).toContain("to");
  });
});

describe("design answer without a design document or CSS", () => {
  it("is still complete", () => {
    const withoutDoc = reader(path.join(FIXTURES, "vocab"), { designDoc: false }).design();
    expect(withoutDoc).toContain("## Rules\nNo design document (DESIGN.md) in the project.");
    expect(withoutDoc).toContain("--brand: #1f6feb");

    const plain = reader(path.join(FIXTURES, "rr-objects")).design();
    expect(plain).toContain("## Building blocks");
    expect(plain).toMatch(/^Button · app, src\/components\/Button\.tsx/m);
    expect(plain).toContain("## Tokens\nNo CSS custom properties or theme found in the app's own files.");
    expect(plain).toContain("## Rules\nNo design document (DESIGN.md) in the project.");
  });
});

describe("incremental update of the vocabulary", () => {
  it("updates one component's entry and the tokens after an edit, in the same reader", () => {
    const dir = mkdtempSync(path.join(TMP_PARENT, ".test-tmp-"));
    tmpDirs.push(dir);
    cpSync(path.join(FIXTURES, "vocab"), path.join(dir, "vocab"), { recursive: true });
    cpSync(path.join(FIXTURES, "stubs"), path.join(dir, "stubs"), { recursive: true });

    const root = path.join(dir, "vocab");
    const r = reader(root);
    const before = r.vocabulary();
    expect(component(before, "Tag").props.map((p) => p.name)).toEqual(["label", "color"]);

    const tagFile = path.join(root, "src/components/Tag.tsx");
    writeFileSync(tagFile, readFileSync(tagFile, "utf8").replace('color?: "gray" | "green" | "red";', 'color?: "gray" | "green" | "red";\n  /** Text size. */\n  size?: "sm" | "md";'));
    const settings = path.join(root, "src/screens/Settings.tsx");
    writeFileSync(settings, readFileSync(settings, "utf8").replace('<Tag label="Pro" color="green" />', '<Tag label="Pro" color="green" size="sm" />'));
    const css = path.join(root, "src/styles/tokens.css");
    writeFileSync(css, readFileSync(css, "utf8").replace("--space-2: 8px;", "--space-2: 10px;"));

    const map = r.update([tagFile, settings, css]);
    const after = r.vocabulary();

    expect(map.stats.reusedFiles).toBeGreaterThan(0);
    expect(prop(component(after, "Tag"), "size")).toMatchObject({ values: ["sm", "md"], doc: "Text size." });
    expect(component(after, "Tag").usage.props.find((p) => p.name === "size")).toEqual({ name: "size", count: 1, values: [{ value: '"sm"', count: 1 }] });
    expect(component(after, "Panel").count).toBe(component(before, "Panel").count);
    expect(after.tokens.find((t) => t.name === "--space-2")?.value).toBe("10px");
    expect(r.vocabulary()).toBe(after);
  });
});

describe("the demo app, with no configuration", () => {
  const r = reader(DEMO);
  const v = r.vocabulary();
  const answer = r.design();

  it("lists the most used building blocks first, each with an example copied from its source", () => {
    const blocks = [...answer.matchAll(/^(\S+) · (app, \S+|@[\w/-]+|[\w-]+) · \d+ uses?/gm)].map((m) => m[1]);
    expect(blocks.slice(0, 6)).toEqual(["Table", "Text", "Group", "Grid", "SectionCard", "Button"]);
    expect(blocks).toContain("PageHeader");

    for (const id of blocks) expectCopiedFromSource(DEMO, component(v, id));
    expect(answer).toContain('<SectionCard title="Customers" description="Active accounts">');
  });

  it("does not list a component= target's props as the component's own", () => {
    const button = component(v, "Button");
    expect(button.props.some((p) => p.name === "to")).toBe(false);
    expect(r.designDetail("Button")).not.toMatch(/^to[?:]/m);
    expect(component(v, "Anchor").props.some((p) => p.name === "to")).toBe(false);
  });

  it("stays under the size limit", () => {
    const tokens = estimateTokens(answer);
    console.log(`demo first answer: ${answer.length} characters, ${tokens} tokens at 4 characters per token`);
    expect(tokens).toBeLessThan(TOKEN_LIMIT);
  });

  it("shows the demo's CSS tokens and theme by name and value", () => {
    for (const line of ["--app-brand: #4155f0", "--app-radius: 12px", "--app-space: 20px", 'primaryColor: "brand"']) {
      expect(answer).toContain(line);
    }
  });

  it("shows package components with their props and compound nesting from real usage", () => {
    const badge = component(v, "Badge");
    expect(badge.module).toBe("@mantine/core");
    expect(prop(badge, "variant").values).toEqual(expect.arrayContaining(["light", "filled", "outline"]));

    expect(component(v, "Table.Tr").usage.parents.map((p) => p.name).sort()).toEqual(["Table.Tbody", "Table.Thead"]);
    expect(component(v, "Table.Th").usage.parents.map((p) => p.name)).toEqual(["Table.Tr"]);
    expect(component(v, "Card.Section").usage.parents.map((p) => p.name)).toEqual(["Card"]);
    expect(r.designDetail("Table")).toMatch(/^Table\.Tr · \d+ uses · inside Table\.Tbody \d+, Table\.Thead \d+ · holds Table\.Td \d+, Table\.Th \d+$/m);
  });
});
