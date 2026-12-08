export type RouterKind = "react-router" | "tanstack-router" | "react-admin";

export interface SourceLocation {
  file: string;
  line: number;
  column: number;
}

export interface RouteParam {
  name: string;
  optional?: boolean;
  splat?: boolean;
}

export interface ComponentRef {
  name: string;
  file?: string;
  module?: string;
  loc?: SourceLocation;
}

export interface ComponentUse {
  name: string;
  file?: string;
  module?: string;
  count: number;
}

export interface TextItem {
  text: string;
  from: "text" | "aria-label" | "label" | "title" | "placeholder" | "alt";
  section?: string;
  loc: SourceLocation;
}

export interface Heading {
  text?: string;
  level?: number;
  translation?: TranslatedLabel;
  loc: SourceLocation;
}

export type ControlKind =
  | "button"
  | "link"
  | "textbox"
  | "checkbox"
  | "radio"
  | "switch"
  | "slider"
  | "select"
  | "combobox"
  | "option"
  | "tab"
  | "menuitem"
  | "file";

export interface Control {
  kind: ControlKind;
  element: string;
  label?: string;
  translation?: TranslatedLabel;
  labelExpression?: string;
  name?: string;
  inputType?: string;
  options?: string[];
  section?: string;
  form?: number;
  loc: SourceLocation;
}

export interface Form {
  label?: string;
  controlCount: number;
  loc: SourceLocation;
}

export interface OutgoingLink {
  to: string;
  target?: string;
  text?: string;
  via: "link" | "navigate";
  loc: SourceLocation;
}

export interface IncomingLink {
  from: string;
  text?: string;
  via: "link" | "navigate";
  loc: SourceLocation;
}

export interface Reach {
  path: string;
  links: IncomingLink[];
}

export interface TranslatedLabel {
  key?: string;
  fallback?: string;
  fn: string;
  loc: SourceLocation;
}

export interface DynamicLabel {
  expression: string;
  source: "prop" | "data";
  loc: SourceLocation;
}

export interface UnresolvedComponent {
  name: string;
  reason: "no-declaration" | "not-a-component" | "lazy-module-not-found";
  loc: SourceLocation;
}

export interface DepthLimit {
  component: string;
  depth: number;
  loc: SourceLocation;
}

export interface ListLimit {
  expression: string;
  items: number;
  read: number;
  loc: SourceLocation;
}

export interface ScreenUnseen {
  translated: TranslatedLabel[];
  dynamic: DynamicLabel[];
  unresolved: UnresolvedComponent[];
  depthLimit: DepthLimit[];
  listLimit: ListLimit[];
}

export interface Screen {
  id: string;
  path: string;
  params: RouteParam[];
  router: RouterKind;
  parent?: string;
  index?: boolean;
  layout?: boolean;
  lazy?: boolean;
  component?: ComponentRef;
  loc: SourceLocation;
  components: ComponentUse[];
  headings: Heading[];
  texts: TextItem[];
  controls: Control[];
  forms: Form[];
  links: OutgoingLink[];
  reach: Reach;
  unseen: ScreenUnseen;
}

export interface UnreadRoute {
  router: RouterKind;
  reason: string;
  loc: SourceLocation;
}

export interface AppMap {
  version: 1;
  note: string;
  routers: RouterKind[];
  hash?: boolean;
  screens: Screen[];
  unseen: {
    routes: UnreadRoute[];
    translated: number;
    dynamic: number;
    unresolved: number;
    depthLimit: number;
    listLimit: number;
  };
  stats: {
    files: number;
    reusedFiles: number;
    programMs: number;
    extractMs: number;
  };
}

export interface CodeReaderOptions {
  root: string;
  tsconfig?: string;
  include?: string[];
  exclude?: string[];
  maxDepth?: number;
  designDoc?: string | false;
}

export interface CodeReader {
  map(): AppMap;
  vocabulary(): Vocabulary;
  design(): string;
  designSearch(words: string): string;
  designDetail(name: string): string;
  update(changedFiles: string[]): AppMap;
  dispose(): void;
}

export type PropValue = string | number | boolean;

export interface PropInfo {
  name: string;
  type: string;
  required: boolean;
  values?: PropValue[];
  openValues?: boolean;
  callback?: string;
  doc?: string;
  default?: string;
  from?: string;
}

export interface PropUsage {
  name: string;
  count: number;
  values: { value: string; count: number }[];
}

export interface Related {
  name: string;
  count: number;
}

export interface UsageExample {
  code: string;
  loc: SourceLocation;
}

export interface VocabularyComponent {
  id: string;
  name: string;
  source: "app" | "package";
  file?: string;
  module?: string;
  loc?: SourceLocation;
  family?: string;
  description?: string;
  screen?: boolean;
  count: number;
  files: number;
  props: PropInfo[];
  htmlProps: number;
  members?: string[];
  usage: {
    props: PropUsage[];
    children: Related[];
    parents: Related[];
    usedWith: Related[];
  };
  examples: UsageExample[];
}

export interface DesignToken {
  name: string;
  value: string;
  source: "css" | "theme";
  file: string;
  line: number;
  selector?: string;
  uses: number;
}

export interface DesignDocument {
  file: string;
  text: string;
  chars: number;
  truncated: boolean;
}

export interface Vocabulary {
  version: 1;
  note: string;
  components: VocabularyComponent[];
  tokens: DesignToken[];
  libraryVariables: Related[];
  designDocument?: DesignDocument;
  stats: {
    files: number;
    cssFiles: number;
    extractMs: number;
  };
}
