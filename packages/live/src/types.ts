export interface ComponentMeta {
  kind: "component";
  name: string;
  file: string;
  line: number;
  screen: boolean;
  actions?: string[];
  d?: () => [string, unknown][];
}

export interface RegisteredMeta {
  kind: "action" | "hook";
  name: string;
  file: string;
}

export interface LiveAction {
  name: string;
  file: string;
  params: string;
  from: "module" | "prop" | "hook";
  consequential: boolean;
  confirm?: string;
  instances?: number;
  call: (...args: unknown[]) => unknown;
}

export interface HookMeta {
  kind: "hook";
  name: string;
  file: string;
  line: number;
  module?: string;
  passed?: string;
  aliases?: string[];
}

export interface MountedComponent {
  id: string;
  name: string;
  file: string;
  line: number;
  screen: boolean;
  parent: string | null;
  data: string[];
  callbacks: string[];
}

export interface ComponentProps {
  component: string;
  root: Element;
  props: Record<string, string>;
}

export interface DataSummary {
  id: string;
  component: string;
  from: string;
  shape: string;
  count?: number;
  sample: unknown;
  note?: string;
  instances?: number;
}

export interface OverviewOptions {
  near?: Element[];
  words?: string;
  data?: number;
  actions?: number;
}

export interface LiveOverview {
  data: DataSummary[];
  moreData: number;
  actions: LiveAction[];
  moreActions: number;
}

export interface LiveCallback {
  name: string;
  from: "prop" | "hook";
  consequential: boolean;
  call: (...args: unknown[]) => unknown;
}

export interface LiveChange {
  mounted: string[];
  unmounted: string[];
  changed: string[];
}

export interface Live {
  mounted(): MountedComponent[];
  data(words?: string): DataSummary[];
  read(words: string): unknown;
  subscribe(listener: (change: LiveChange) => void): () => void;
  subscribe(words: string, listener: (change: LiveChange) => void): () => void;
  callbacks(component: string): LiveCallback[];
  actions(): LiveAction[];
  hooks(): Record<string, (...args: unknown[]) => unknown>;
  guard(value: unknown, onFunction: (fn: (...args: unknown[]) => unknown, key: string) => unknown): unknown;
  element(component: string): Element | null;
  propsAt(el: Element): ComponentProps[];
  overview(options?: OverviewOptions): LiveOverview;
}

export interface PropFact {
  name: string;
  type: string;
  values?: unknown[];
  callback?: string;
}

export interface ComponentFacts {
  name: string;
  file: string;
  screen: boolean;
  callsAppHooks: string[];
  callsPackageHooks?: string[];
  readsModuleData?: string[];
  props?: PropFact[];
  files?: number;
}

export interface Choice {
  instrument: boolean;
  reason: string;
}
