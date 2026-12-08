import path from "node:path";
import { designAnswer, detailAnswer, searchAnswer } from "./answers.ts";
import { buildAppMap } from "./app-map.ts";
import { createProjectContext, type ProjectContext } from "./context.ts";
import { createFileFilter } from "./filter.ts";
import { createProgramHolder, type ProgramState } from "./program.ts";
import type { AppMap, CodeReader, CodeReaderOptions, Vocabulary } from "./types.ts";
import { buildVocabulary } from "./vocabulary.ts";

const DEFAULT_MAX_DEPTH = 6;

interface Snapshot {
  state: ProgramState;
  ctx: ProjectContext;
  map?: AppMap;
  vocabulary?: Vocabulary;
}

export function createCodeReader(options: CodeReaderOptions): CodeReader {
  const root = path.resolve(options.root);
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const holder = createProgramHolder({ ...options, root });
  const filter = createFileFilter(options.include, options.exclude);
  let snapshot: Snapshot | undefined;

  function current(): Snapshot {
    if (!snapshot) {
      const state = holder.current();
      snapshot = { state, ctx: createProjectContext(root, state.program) };
    }

    return snapshot;
  }

  function map(): AppMap {
    const s = current();
    if (s.map) return s.map;

    const started = performance.now();
    const built = buildAppMap(s.ctx, maxDepth);
    s.map = {
      ...built,
      stats: {
        files: s.ctx.projectFiles().length,
        reusedFiles: s.state.reusedFiles,
        programMs: Math.round(s.state.programMs),
        extractMs: Math.round(performance.now() - started),
      },
    };

    return s.map;
  }

  function vocabulary(): Vocabulary {
    const s = current();
    if (s.vocabulary) return s.vocabulary;

    const appMap = map();
    const started = performance.now();
    const { files, cssFiles, ...built } = buildVocabulary(s.ctx, appMap, filter, options.designDoc);
    s.vocabulary = { ...built, stats: { files, cssFiles, extractMs: Math.round(performance.now() - started) } };

    return s.vocabulary;
  }

  return {
    map,
    vocabulary,
    design: () => designAnswer(vocabulary()),
    designSearch: (words) => searchAnswer(vocabulary(), words),
    designDetail: (name) => detailAnswer(vocabulary(), name),

    update(changedFiles) {
      const state = holder.rebuild(changedFiles);
      snapshot = { state, ctx: createProjectContext(root, state.program) };

      return map();
    },

    dispose() {
      holder.dispose();
      snapshot = undefined;
    },
  };
}
