const WORD_BOUNDARY = /[.\s_:-]+|(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/;
const NEAREST_LIMIT = 3;

export function words(name: string): string[] {
  return name
    .split(WORD_BOUNDARY)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

export function nearest(name: string, candidates: Iterable<string>, limit = NEAREST_LIMIT): string[] {
  const target = name.toLowerCase();
  const targetWords = new Set(words(name).map(stem));
  const scored: { candidate: string; distance: number; shared: number }[] = [];
  const seen = new Set<string>();

  for (const candidate of candidates) {
    if (candidate === name || seen.has(candidate)) continue;
    seen.add(candidate);
    const distance = editDistance(target, candidate.toLowerCase());
    const shared = new Set(words(candidate).map(stem).filter((word) => targetWords.has(word))).size;
    const close = distance <= Math.max(1, Math.floor(target.length / 3));
    if (close || shared > 0) scored.push({ candidate, distance, shared });
  }

  scored.sort((a, b) => b.shared - a.shared || a.distance - b.distance);
  return scored.slice(0, limit).map((entry) => entry.candidate);
}

function stem(word: string): string {
  return word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word;
}

function editDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }

  return rows[a.length][b.length];
}
