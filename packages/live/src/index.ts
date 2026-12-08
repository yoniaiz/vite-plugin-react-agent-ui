import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCodeReader, type CodeReader } from "@agent-ui/code-reader";
import type { Plugin } from "vite";
import { choose } from "./rule.ts";
import { analyze, RUNTIME_ID, transformLive, type FoundFunction } from "./transform.ts";
import type { Choice, ComponentFacts, PropFact } from "./types.ts";

export interface LiveOptions {
  reader?: CodeReader | (() => CodeReader | null);
}

export interface LiveDecision extends Choice {
  name: string;
  file: string;
  line: number;
}

export interface LiveApi {
  decisions(): LiveDecision[];
}

export type LivePlugin = Omit<Plugin, "api"> & { api: LiveApi };

interface Facts {
  screens: { name: string; file: string; line?: number }[];
  components: Map<string, { props: PropFact[]; files: number }>;
}

const SOURCE = /\.[cm]?[jt]sx?$/;
const HOOK_NAME = /^use[A-Z0-9]/;

export function liveTransform(options: LiveOptions = {}): LivePlugin {
  const runtimeFile = fileURLToPath(new URL(import.meta.url.endsWith(".ts") ? "./runtime.ts" : "./live-runtime.js", import.meta.url));
  const decisions = new Map<string, LiveDecision>();
  let root = process.cwd();
  const shared = typeof options.reader === "function" ? options.reader : null;
  let reader = typeof options.reader === "object" ? options.reader : null;
  let ownReader = false;
  let facts: Facts | null = null;
  let factsFrom: unknown = null;

  const readFacts = (): Facts => {
    if (shared) reader = shared() ?? reader;
    if (!reader) {
      reader = createCodeReader({ root });
      ownReader = true;
    }
    const map = reader.map();
    if (facts && factsFrom === map) return facts;
    factsFrom = map;
    const screens = map
      .screens.flatMap((screen) =>
        screen.component?.file ? [{ name: screen.component.name, file: screen.component.file, line: screen.component.loc?.line }] : [],
      );
    const components = new Map<string, { props: PropFact[]; files: number }>();
    for (const component of reader.vocabulary().components) {
      if (component.source === "app" && component.file) {
        components.set(`${component.file}#${component.name}`, { props: component.props, files: component.files });
      }
    }
    facts = { screens, components };
    return facts;
  };

  const isAppFile = (id: string) => {
    if (id.startsWith("\0") || id.includes("?") || id.includes("/node_modules/")) return false;
    if (!SOURCE.test(id) || id === runtimeFile) return false;
    const relative = path.relative(root, id);
    return !relative.startsWith("..") && !path.isAbsolute(relative);
  };

  return {
    name: "agent-ui:live",
    enforce: "pre",

    configResolved(config) {
      root = config.root;
    },

    resolveId(id) {
      return id === RUNTIME_ID ? runtimeFile : null;
    },

    async transform(code, id) {
      if (!isAppFile(id)) return null;
      if (!/\buse[A-Z0-9]|<[A-Z]|\bexport\s+(async\s+)?(function|const)\b/.test(code)) return null;

      const file = path.relative(root, id).split(path.sep).join("/");
      const analysis = analyze(code, id);
      if (analysis.functions.length === 0 && analysis.signatures.length === 0) return null;

      const appHooks = new Set<string>();
      const appComponents = new Set<string>();
      const appActions = new Map<string, string>();
      const fromApp = new Map<string, string | null>();
      for (const [local, from] of analysis.imports) {
        if (!fromApp.has(from)) {
          const resolved = await this.resolve(from, id, { skipSelf: true });
          const target = resolved && !resolved.external ? resolved.id.split("?")[0] : "";
          fromApp.set(from, target && isAppFile(target) ? path.relative(root, target).split(path.sep).join("/") : null);
        }
        const appFile = fromApp.get(from);
        if (!appFile) continue;
        if (HOOK_NAME.test(local)) appHooks.add(local);
        else if (/^[A-Z]/.test(local)) appComponents.add(local);
        else appActions.set(local, appFile);
      }

      const known = readFacts();
      const decide = (found: FoundFunction) => {
        const screen = known.screens.some(
          (item) => item.file === file && (item.name === found.name || item.line === found.line),
        );
        const usage = known.components.get(`${file}#${found.name}`);
        const componentFacts: ComponentFacts = {
          name: found.name,
          file,
          screen,
          callsAppHooks: found.hookCalls,
          callsPackageHooks: found.packageHookCalls,
          readsModuleData: found.moduleData,
          props: usage?.props,
          files: usage?.files,
        };
        const choice = choose(componentFacts);
        decisions.set(`${file}#${found.name}`, { name: found.name, file, line: found.line, ...choice });
        return { instrument: choice.instrument, screen };
      };

      const result = transformLive({ code, id, file, appHooks, appComponents, appActions, analysis, decide });
      return result ? { code: result.code, map: result.map } : null;
    },

    watchChange(id) {
      if (ownReader && reader && isAppFile(id)) {
        reader.update([id]);
        facts = null;
        factsFrom = null;
      }
    },

    closeBundle() {
      if (ownReader && reader) {
        reader.dispose();
        reader = null;
        facts = null;
      }
    },

    api: {
      decisions: () => [...decisions.values()].sort((x, y) => x.file.localeCompare(y.file) || x.line - y.line),
    },
  };
}

export { choose, propKind, FEW_FILES } from "./rule.ts";
export { analyze, transformLive, RUNTIME_ID } from "./transform.ts";
export type * from "./types.ts";
