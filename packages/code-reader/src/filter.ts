import path from "node:path";

export interface FileFilter {
  counts(file: string): boolean;
  excluded(file: string): boolean;
}

const GLOB_CHARS = /[*?[\]{}]/;

function normalize(pattern: string): string {
  return pattern.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
}

function matches(file: string, pattern: string): boolean {
  const p = normalize(pattern);
  if (!GLOB_CHARS.test(p)) return file === p || file.startsWith(`${p}/`);

  return path.posix.matchesGlob(file, p) || path.posix.matchesGlob(file, `${p}/**`);
}

export function createFileFilter(include: string[] | undefined, exclude: string[] | undefined): FileFilter {
  const excluded = (file: string) => (exclude ?? []).some((p) => matches(file, p));

  return {
    excluded,
    counts: (file) => !excluded(file) && (!include?.length || include.some((p) => matches(file, p))),
  };
}
