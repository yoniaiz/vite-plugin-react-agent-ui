import type { DesignToken, PropInfo, Related, Vocabulary, VocabularyComponent } from "./types.ts";

export const CHARS_PER_TOKEN = 4;
export const DESIGN_ANSWER_CHARS = 7_500;

const SEARCH_ANSWER_CHARS = 6_000;
const DETAIL_ANSWER_CHARS = 16_000;
const TOKENS_SECTION_CHARS = 1_600;
const RULES_SECTION_CHARS = 1_800;
const MAX_SEARCH_RESULTS = 6;
const MAX_SIGNATURE_PROPS = 8;
const MAX_USUAL_PROPS = 5;
const MAX_INLINE_VALUES = 6;
const MAX_ARRAY_PREVIEW = 4;
const SHARED_GROUP_COMPONENTS = 3;
const STOP_WORDS = new Set([
  "a", "an", "and", "the", "for", "to", "of", "with", "in", "on", "or", "is", "it", "me", "i", "my", "we",
  "something", "some", "thing", "things", "component", "components", "show", "need", "want", "like", "that", "this",
]);

export function sharedPropGroups(vocabulary: Pick<Vocabulary, "components">): Set<string> {
  const groupUse = new Map<string, number>();
  for (const c of vocabulary.components) {
    for (const g of new Set(c.props.map((p) => p.from).filter((g): g is string => !!g))) groupUse.set(g, (groupUse.get(g) ?? 0) + 1);
  }

  return new Set([...groupUse.entries()].filter(([, n]) => n >= SHARED_GROUP_COMPONENTS).map(([g]) => g));
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function origin(c: VocabularyComponent): string {
  return c.source === "app" ? `app, ${c.file}` : c.module ?? "package";
}

function propType(p: PropInfo): string {
  if (p.values && p.values.length <= MAX_INLINE_VALUES) {
    const literal = p.values.map((v) => (typeof v === "string" ? JSON.stringify(v) : String(v))).join(" | ");

    return p.openValues ? `${literal} | …` : literal;
  }

  return p.callback ?? p.type;
}

function signature(p: PropInfo): string {
  const fallback = p.default ? ` = ${p.default}` : "";

  return `${p.name}${p.required ? "" : "?"}: ${propType(p)}${fallback}`;
}

function related(list: Related[], limit = list.length): string {
  return list.slice(0, limit).map((r) => `${r.name} ${r.count}`).join(", ");
}

function usual(c: VocabularyComponent, limit: number): string {
  return c.usage.props
    .slice(0, limit)
    .map((p) => {
      const value = p.values[0];
      const shown = value && value.value !== "{…}" && value.count > 1 ? `${p.name}=${value.value}` : p.name;

      return `${shown} ${p.count}`;
    })
    .join(", ");
}

function ownProps(c: VocabularyComponent, shared: Set<string>): PropInfo[] {
  return c.props.filter((p) => !p.from || !shared.has(p.from));
}

function indent(code: string, by = "  "): string {
  return code
    .split("\n")
    .map((l) => `${by}${l}`)
    .join("\n");
}

function familyOf(vocabulary: Vocabulary, c: VocabularyComponent): VocabularyComponent[] {
  return vocabulary.components.filter((m) => m.family === c.id);
}

function block(c: VocabularyComponent, members: VocabularyComponent[], shared: Set<string>): string {
  const total = c.count + members.reduce((n, m) => n + m.count, 0);
  const head = `${c.id} · ${origin(c)} · ${plural(c.count, "use")} in ${plural(c.files, "file")}`;
  const lines = [head];

  if (members.length) lines.push(`  family, ${total} uses: ${members.map((m) => `${m.name} ${m.count}`).join(", ")}`);
  if (c.description) lines.push(`  ${c.description}`);

  if (c.source === "app") {
    const props = ownProps(c, shared);
    const shown = props.slice(0, MAX_SIGNATURE_PROPS).map(signature).join(", ");
    if (shown) lines.push(`  props: ${shown}${props.length > MAX_SIGNATURE_PROPS ? ", …" : ""}`);
  } else {
    const shown = usual(c, MAX_USUAL_PROPS);
    if (shown) lines.push(`  usual props: ${shown}`);
  }

  const example = c.examples[0];
  if (example) lines.push(`  e.g. ${example.loc.file}:${example.loc.line}`, indent(example.code, "    "));

  return lines.join("\n");
}

function arrayPreview(value: string): string {
  if (!value.startsWith("[")) return value;

  try {
    const items = JSON.parse(value) as unknown[];
    if (items.length <= MAX_ARRAY_PREVIEW) return value;

    const show = (v: unknown) => JSON.stringify(v);

    return `[${show(items[0])}, ${show(items[1])}, … ${show(items[items.length - 1])}] (${items.length} values)`;
  } catch {
    return value;
  }
}

function tokenLines(tokens: DesignToken[]): string[] {
  const groups = new Map<string, DesignToken[]>();
  for (const t of tokens) {
    const key = `${t.file} ${t.selector ?? ""}`.trim();
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const lines: string[] = [];
  for (const [key, list] of groups) {
    lines.push(key);
    for (const t of list) {
      const uses = t.source === "css" ? ` (used ${t.uses})` : "";
      lines.push(`  ${t.name}: ${arrayPreview(t.value)}${uses}`);
    }
  }

  return lines;
}

function fit(lines: string[], maxChars: number, more: (left: number) => string): string {
  const out: string[] = [];
  let size = 0;
  for (let i = 0; i < lines.length; i++) {
    if (size + lines[i].length + 1 > maxChars) {
      out.push(more(lines.length - i));
      break;
    }
    out.push(lines[i]);
    size += lines[i].length + 1;
  }

  return out.join("\n");
}

function tokensSection(vocabulary: Vocabulary, maxChars: number): string {
  const lines = tokenLines(vocabulary.tokens);
  const body = lines.length ? fit(lines, maxChars, (n) => `  … ${n} more lines; see_design({ text: "token" }) lists them`) : "No CSS custom properties or theme found in the app's own files.";
  const library = vocabulary.libraryVariables.length
    ? `\nLibrary variables the app's own styles use: ${related(vocabulary.libraryVariables, 8)}`
    : "";

  return `## Tokens\n${body}${library}`;
}

function rulesSection(vocabulary: Vocabulary, maxChars: number): string {
  const doc = vocabulary.designDocument;
  if (!doc) return "## Rules\nNo design document (DESIGN.md) in the project.";

  if (doc.text.length <= maxChars) return `## Rules, from ${doc.file}\n${doc.text}`;

  const cut = doc.text.slice(0, maxChars);
  const end = Math.max(cut.lastIndexOf("\n"), maxChars / 2);

  return `## Rules, from ${doc.file}\n${doc.text.slice(0, end)}\n… cut at ${end} of ${doc.chars} characters; see_design({ name: "${doc.file}" }) gives all of it.`;
}

interface Group {
  root: VocabularyComponent;
  members: VocabularyComponent[];
  total: number;
}

function groups(vocabulary: Vocabulary): Group[] {
  const out: Group[] = [];
  for (const c of vocabulary.components) {
    if (c.family || c.screen) continue;
    const members = familyOf(vocabulary, c);
    out.push({ root: c, members, total: c.count + members.reduce((n, m) => n + m.count, 0) });
  }

  return out.sort((a, b) => b.total - a.total || a.root.id.localeCompare(b.root.id));
}

export function designAnswer(vocabulary: Vocabulary, maxChars = DESIGN_ANSWER_CHARS): string {
  const shared = sharedPropGroups(vocabulary);
  const all = groups(vocabulary);
  const header = [
    "# The app's design",
    `The building blocks this app uses, read from its source: ${plural(vocabulary.components.length, "component")} in ${plural(vocabulary.stats.files, "file")}, most used first.`,
    "Write UI with them in the same JSX. Examples are the app's own markup, shortened (… marks a cut).",
    'see_design({ text: "words" }) finds others; see_design({ name: "Name" }) gives all props, nesting and more examples.',
  ].join("\n");
  const tokens = tokensSection(vocabulary, TOKENS_SECTION_CHARS);
  const rules = rulesSection(vocabulary, RULES_SECTION_CHARS);

  let left = maxChars - header.length - tokens.length - rules.length - 64;
  const blocks: string[] = [];
  let shownCount = 0;
  for (const g of all) {
    const text = block(g.root, g.members, shared);
    if (text.length + 2 > left - 400) break;
    blocks.push(text);
    left -= text.length + 2;
    shownCount++;
  }

  const rest = all.slice(shownCount);
  let more = "";
  if (rest.length) {
    const names: string[] = [];
    let size = 0;
    for (const g of rest) {
      const item = `${g.root.id} ${g.total}`;
      if (size + item.length + 2 > left - 60) break;
      names.push(item);
      size += item.length + 2;
    }
    const hidden = rest.length - names.length;
    more = `\nAlso used (uses): ${names.join(", ")}${hidden ? `, and ${hidden} more` : ""}`;
  }

  const blocksTitle = `## Building blocks (${shownCount} of ${all.length}, by uses)`;

  return [header, `${blocksTitle}\n\n${blocks.join("\n\n")}${more}`, tokens, rules].join("\n\n");
}

function words(text: string): string[] {
  return text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP_WORDS.has(w))
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
}

function scoreComponent(c: VocabularyComponent, query: string[]): { score: number; strong: boolean } {
  const name = new Set(words(c.name));
  const nameText = c.name.toLowerCase();
  const props = new Set(c.props.flatMap((p) => words(p.name)));
  const docs = new Set(words([c.description ?? "", ...c.props.map((p) => p.doc ?? "")].join(" ")));
  const examples = new Set(words(c.examples.map((e) => e.code).join(" ")));
  const module = new Set(words(c.module ?? c.file ?? ""));

  let score = 0;
  let weak = 0;
  for (const w of query) {
    if (name.has(w)) score += 6;
    else if (nameText.includes(w)) score += 3;
    if (props.has(w)) score += 2;
    if (docs.has(w)) score += 2;
    if (module.has(w)) score += 1;
    if (examples.has(w)) weak += 1;
  }

  const total = score + weak;

  return { score: total ? total + Math.log10(1 + c.count) : 0, strong: score > 0 };
}

export function searchAnswer(vocabulary: Vocabulary, text: string): string {
  const query = words(text);
  const shared = sharedPropGroups(vocabulary);
  if (!query.length) return `# Design search: "${text}"\nNo searchable words. Try names, props or what it is for, such as "table" or "date".`;

  const byId = new Map(vocabulary.components.map((c) => [c.id, c]));
  const best = new Map<VocabularyComponent, { score: number; strong: boolean }>();
  for (const c of vocabulary.components) {
    const found = scoreComponent(c, query);
    if (!found.score) continue;

    const root = (c.family && byId.get(c.family)) || c;
    const known = best.get(root);
    if (!known || found.score > known.score) best.set(root, { score: found.score, strong: found.strong || !!known?.strong });
    else if (found.strong) known.strong = true;
  }
  const scored = [...best.entries()]
    .map(([c, found]) => ({ c, ...found }))
    .sort((a, b) => b.score - a.score || b.c.count - a.c.count);
  const strong = scored.filter((m) => m.strong);
  const matches = (strong.length ? strong : scored).slice(0, MAX_SEARCH_RESULTS);
  const alsoIn = strong.length ? scored.filter((m) => !m.strong).map((m) => m.c.id) : [];

  const tokenQuery = query.filter((w) => w !== "token" && w !== "variable" && w !== "css");
  const wantsAllTokens = tokenQuery.length < query.length;
  const tokens = vocabulary.tokens.filter((t) => {
    if (wantsAllTokens && !tokenQuery.length) return true;
    const own = new Set(words(`${t.name} ${t.value}`));

    return tokenQuery.some((w) => own.has(w) || t.name.toLowerCase().includes(w));
  });

  const parts = [`# Design search: "${text}"`];
  if (matches.length) {
    parts.push(matches.map((m) => block(m.c, familyOf(vocabulary, m.c), shared)).join("\n\n"));
    if (alsoIn.length) parts.push(`The words also appear in examples of: ${alsoIn.slice(0, 12).join(", ")}`);
  } else {
    parts.push("No component matches. see_design() lists the building blocks the app uses most.");
  }
  if (tokens.length) parts.push(`## Tokens\n${fit(tokenLines(tokens), TOKENS_SECTION_CHARS * 2, (n) => `  … ${n} more lines`)}`);

  return clipAnswer(parts.join("\n\n"), SEARCH_ANSWER_CHARS);
}

function clipAnswer(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);

  return `${cut.slice(0, cut.lastIndexOf("\n"))}\n… cut to stay small.`;
}

function propLines(c: VocabularyComponent, shared: Set<string>): string[] {
  const own = ownProps(c, shared);
  const lines = own.map((p) => {
    const doc = p.doc ? ` · ${p.doc}` : "";
    const values = p.values && p.values.length > MAX_INLINE_VALUES ? ` · values: ${p.values.join(", ")}` : "";

    return `${signature(p)}${values}${doc}`;
  });

  const byGroup = new Map<string, string[]>();
  for (const p of c.props) {
    if (p.from && shared.has(p.from)) byGroup.set(p.from, [...(byGroup.get(p.from) ?? []), p.name]);
  }
  for (const [group, names] of byGroup) lines.push(`also the shared ${group} props: ${names.join(", ")}`);
  if (c.htmlProps) lines.push(`plus ${c.htmlProps} standard HTML and React attributes (className, style, aria-*, event handlers).`);

  return lines;
}

function memberLine(m: VocabularyComponent): string {
  const inside = m.usage.parents.length ? ` · inside ${related(m.usage.parents, 4)}` : "";
  const holds = m.usage.children.length ? ` · holds ${related(m.usage.children, 5)}` : "";

  return `${m.name} · ${plural(m.count, "use")}${inside}${holds}`;
}

function detailOf(vocabulary: Vocabulary, c: VocabularyComponent, shared: Set<string>): string {
  const parts: string[] = [];
  const where = c.source === "app" ? `app component, ${c.loc ? `${c.loc.file}:${c.loc.line}` : c.file}` : `from ${c.module ?? "a package"}`;
  const screen = c.screen ? " · a screen of the app (route component)" : "";
  parts.push(`# ${c.id}\n${where} · ${plural(c.count, "use")} in ${plural(c.files, "file")}${screen}${c.description ? `\n${c.description}` : ""}`);

  const props = propLines(c, shared);
  parts.push(`## Props, from the types\n${props.length ? props.join("\n") : "none"}`);

  const usage = [
    c.usage.props.length
      ? `props the app passes: ${c.usage.props
          .map((p) => `${p.name} ${p.count} (${p.values.map((v) => `${v.value} ${v.count}`).join(", ")})`)
          .join("; ")}`
      : "the app passes no props",
    c.usage.children.length ? `holds: ${related(c.usage.children)}` : "holds nothing",
    c.usage.parents.length ? `sits inside: ${related(c.usage.parents)}` : "",
    c.usage.usedWith.length ? `in the same files as: ${related(c.usage.usedWith)}` : "",
  ].filter(Boolean);
  parts.push(`## How the app uses it\n${usage.join("\n")}`);

  const rootId = c.family ?? c.id;
  const root = vocabulary.components.find((x) => x.id === rootId);
  const members = vocabulary.components.filter((x) => x.family === rootId);
  if (members.length || root?.members?.length) {
    const used = [root, ...members].filter((x): x is VocabularyComponent => !!x);
    const usedNames = new Set(used.map((x) => x.name));
    const unused = (root?.members ?? []).filter((m) => !usedNames.has(m));
    const lines = used.map(memberLine);
    if (unused.length) lines.push(`available, not used by the app: ${unused.join(", ")}`);
    parts.push(`## Family ${root?.name ?? rootId}, nesting as the app writes it\n${lines.join("\n")}`);
  }

  if (c.examples.length) {
    parts.push(`## Examples from the app\n${c.examples.map((e) => `${e.loc.file}:${e.loc.line}\n${e.code}`).join("\n\n")}`);
  }

  return parts.join("\n\n");
}

export function detailAnswer(vocabulary: Vocabulary, name: string): string {
  const doc = vocabulary.designDocument;
  const wanted = name.trim();
  if (doc && (wanted === doc.file || wanted.toLowerCase() === "rules" || wanted.toLowerCase() === "design.md")) {
    const cut = doc.truncated ? `\n… the reader keeps the first ${doc.text.length} of ${doc.chars} characters.` : "";

    return `# ${doc.file}\n${doc.text}${cut}`;
  }

  const lower = wanted.toLowerCase();
  let found = vocabulary.components.filter((c) => c.id === wanted);
  if (!found.length) found = vocabulary.components.filter((c) => c.name === wanted);
  if (!found.length) found = vocabulary.components.filter((c) => c.name.toLowerCase() === lower);

  if (!found.length) {
    return `# ${wanted}\nThe app does not use a component with this name.\n\n${searchAnswer(vocabulary, wanted)}`;
  }

  const shared = sharedPropGroups(vocabulary);
  const header = found.length > 1 ? `${found.length} different components are named ${wanted}:\n\n` : "";

  return clipAnswer(header + found.map((c) => detailOf(vocabulary, c, shared)).join("\n\n---\n\n"), DETAIL_ANSWER_CHARS);
}
