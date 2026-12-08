import path from "node:path";
import ts from "typescript";

export interface ProjectConfig {
  options: ts.CompilerOptions;
  fileNames: string[];
}

export interface ProgramState {
  program: ts.Program;
  reusedFiles: number;
  programMs: number;
}

export interface ProgramHolder {
  current(): ProgramState;
  rebuild(changedFiles: string[]): ProgramState;
  dispose(): void;
}

interface ConfigInput {
  root: string;
  tsconfig?: string;
  include?: string[];
  exclude?: string[];
}

const DEFAULT_INCLUDE = ["src/**/*"];

const FALLBACK_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  allowJs: true,
  noEmit: true,
  skipLibCheck: true,
};

function parseConfigFile(configPath: string, input: ConfigInput): ts.ParsedCommandLine {
  const read = ts.readConfigFile(configPath, ts.sys.readFile);
  const json = (read.config ?? {}) as Record<string, unknown>;

  if (input.include) json.include = input.include;
  if (input.exclude) json.exclude = input.exclude;

  return ts.parseJsonConfigFileContent(json, ts.sys, path.dirname(configPath), undefined, configPath);
}

function hasJsxOption(parsed: ts.ParsedCommandLine): boolean {
  return parsed.options.jsx !== undefined;
}

export function loadProjectConfig(input: ConfigInput): ProjectConfig {
  const root = path.resolve(input.root);
  const configPath = input.tsconfig
    ? path.resolve(root, input.tsconfig)
    : ts.findConfigFile(root, ts.sys.fileExists, "tsconfig.json");

  if (!configPath || !configPath.startsWith(root)) {
    const json = { include: input.include ?? DEFAULT_INCLUDE, exclude: input.exclude };
    const parsed = ts.parseJsonConfigFileContent(json, ts.sys, root, FALLBACK_OPTIONS);

    return { options: parsed.options, fileNames: parsed.fileNames };
  }

  const parsed = parseConfigFile(configPath, input);
  const referenced = (parsed.projectReferences ?? []).map((ref) =>
    parseConfigFile(ts.resolveProjectReferencePath(ref), input),
  );

  const all = [parsed, ...referenced];
  const withJsx = all.find((p) => hasJsxOption(p) && p.fileNames.length > 0) ?? all.find(hasJsxOption) ?? parsed;
  const fileNames = [...new Set(all.flatMap((p) => p.fileNames))];

  return {
    options: { allowJs: true, ...withJsx.options, noEmit: true, composite: false, incremental: false },
    fileNames,
  };
}

export function createProgramHolder(input: ConfigInput): ProgramHolder {
  let config = loadProjectConfig(input);
  const cache = new Map<string, ts.SourceFile>();
  const baseHost = ts.createCompilerHost(config.options, true);

  const host: ts.CompilerHost = {
    ...baseHost,
    getSourceFile(fileName, languageVersion, onError, shouldCreate) {
      const key = path.resolve(fileName);
      const cached = cache.get(key);
      if (cached) return cached;

      const created = baseHost.getSourceFile(fileName, languageVersion, onError, shouldCreate);
      if (created) cache.set(key, created);

      return created;
    },
  };

  function build(oldProgram?: ts.Program): ProgramState {
    const started = performance.now();
    const program = ts.createProgram({
      rootNames: config.fileNames,
      options: config.options,
      host,
      oldProgram,
    });

    let reusedFiles = 0;
    if (oldProgram) {
      for (const sf of program.getSourceFiles()) {
        if (oldProgram.getSourceFile(sf.fileName) === sf) reusedFiles++;
      }
    }

    return { program, reusedFiles, programMs: performance.now() - started };
  }

  let state = build();

  return {
    current: () => state,

    rebuild(changedFiles) {
      for (const file of changedFiles) cache.delete(path.resolve(input.root, file));
      config = loadProjectConfig(input);
      state = build(state.program);

      return state;
    },

    dispose() {
      cache.clear();
    },
  };
}
