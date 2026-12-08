export interface KeptView {
  key: string;
  title: string;
  source: string;
  surface: string;
  savedAt: string;
}

export const KEPT_KEY = "agent-ui:kept";

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function isKept(value: unknown): value is KeptView {
  const entry = value as KeptView | null;
  return Boolean(entry) && typeof entry!.key === "string" && typeof entry!.title === "string" && typeof entry!.source === "string" && typeof entry!.surface === "string";
}

export function readKept(): KeptView[] {
  try {
    const parsed = JSON.parse(storage()?.getItem(KEPT_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isKept) : [];
  } catch {
    return [];
  }
}

export function writeKept(entries: KeptView[]) {
  const store = storage();
  if (!store) throw new Error("this browser keeps no storage for the page");
  if (entries.length === 0) store.removeItem(KEPT_KEY);
  else store.setItem(KEPT_KEY, JSON.stringify(entries));
}

export function hasKept() {
  return readKept().length > 0;
}
