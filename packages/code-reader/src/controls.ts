import type { ControlKind } from "./types.ts";

const ROLE_KINDS = new Set<ControlKind>([
  "button",
  "link",
  "textbox",
  "checkbox",
  "radio",
  "switch",
  "slider",
  "combobox",
  "option",
  "tab",
  "menuitem",
]);

const INPUT_TYPES: Record<string, ControlKind | null> = {
  checkbox: "checkbox",
  radio: "radio",
  range: "slider",
  submit: "button",
  button: "button",
  reset: "button",
  image: "button",
  file: "file",
  hidden: null,
};

const TRIGGER_OWNERS: Record<string, ControlKind> = {
  Tabs: "tab",
  Select: "select",
  Combobox: "combobox",
  Autocomplete: "combobox",
};

const NAME_PATTERNS: [RegExp, ControlKind][] = [
  [/(^|[a-z])(Nav)?Link$|^Anchor$/, "link"],
  [/(Button|^Fab|ActionIcon)$/, "button"],
  [/(FileInput|FileButton|Dropzone)$/, "file"],
  [/(TextField|TextInput|Input|Textarea|TextArea|SearchField|NumberField)$/, "textbox"],
  [/(Checkbox|^Chip)$/, "checkbox"],
  [/(Radio|RadioGroup|SegmentedControl)$/, "radio"],
  [/(Switch|^Toggle)$/, "switch"],
  [/(Slider|RangeSlider)$/, "slider"],
  [/(Autocomplete|Combobox|ComboBox)$/, "combobox"],
  [/(Select|NativeSelect|Picker|MultiSelect)$/, "select"],
  [/(^|[a-z.])Tab$/, "tab"],
  [/(MenuItem|Menu\.Item|DropdownMenuItem)$/, "menuitem"],
  [/(Option|SelectItem|Select\.Item|ListboxOption)$/, "option"],
];

const HEADING_PATTERN = /(Heading|Title|Legend)$/;

export function roleKind(role: string | undefined): ControlKind | undefined {
  return role && ROLE_KINDS.has(role as ControlKind) ? (role as ControlKind) : undefined;
}

export function intrinsicKind(tag: string, inputType: string | undefined, hasHref: boolean): ControlKind | null | undefined {
  if (tag === "button") return "button";
  if (tag === "a") return hasHref ? "link" : undefined;
  if (tag === "select") return "select";
  if (tag === "textarea") return "textbox";
  if (tag === "option") return "option";
  if (tag !== "input") return undefined;

  const type = (inputType ?? "text").toLowerCase();
  if (type in INPUT_TYPES) return INPUT_TYPES[type];

  return "textbox";
}

export function nameKind(tag: string): ControlKind | undefined {
  const parts = tag.split(".");
  const last = parts[parts.length - 1]!;
  const owner = parts.length > 1 ? parts[parts.length - 2]! : undefined;

  if (owner && (last === "Root" || last === "Control" || last === "Input")) {
    const fromOwner = nameKind(owner);
    if (fromOwner) return fromOwner;
    if (last === "Input" || last === "Control") return "textbox";
  }

  if (owner && last === "Trigger") return TRIGGER_OWNERS[owner] ?? "button";
  if (owner && last === "Item" && /Menu$/.test(owner)) return "menuitem";
  if (owner && last === "Item" && /(Select|Combobox|Listbox)$/.test(owner)) return "option";
  if (owner && last === "Item" && /Radio/.test(owner)) return "radio";

  for (const [pattern, kind] of NAME_PATTERNS) {
    if (pattern.test(tag) || pattern.test(last)) return kind;
  }

  return undefined;
}

export function intrinsicHeadingLevel(tag: string): number | undefined {
  const match = /^h([1-6])$/.exec(tag);

  return match ? Number(match[1]) : undefined;
}

export function isHeadingName(tag: string): boolean {
  const last = tag.split(".").pop()!;

  return HEADING_PATTERN.test(last) || HEADING_PATTERN.test(tag.replace(".", ""));
}

export function isFormName(tag: string): boolean {
  return tag === "Form" || tag === "Form.Root";
}
