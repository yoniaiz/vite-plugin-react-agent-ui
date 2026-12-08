export const REDACTED = "[redacted]";

export interface Secrets {
  all: boolean;
  strings: Set<string>;
  long: string[];
  numbers: Set<number>;
}

const SECRET_KEY = /(password|passwd|passcode|passphrase|secret|token|apikey|privatekey|cardnumber|creditcard|cardcvc|cvc|cvv|ssn|iban|otp|pincode)/;
const MIN_SHORT = 2;
const MIN_CONTAINED = 6;
const SAMPLE_ITEMS = 3;
const NESTED_ITEMS = 2;
const SHAPE_ITEMS = 50;
const SHAPE_KEYS = 16;
const SHAPE_DEPTH = 2;
const SAMPLE_DEPTH = 3;
const STRING_MAX = 80;
const COPY_DEPTH = 32;

export function emptySecrets(): Secrets {
  return { all: false, strings: new Set(), long: [], numbers: new Set() };
}

export function addSecretText(secrets: Secrets, text: string) {
  const value = text.trim();
  if (value.length < MIN_SHORT) return;
  if (!secrets.strings.has(value)) {
    secrets.strings.add(value);
    if (value.length >= MIN_CONTAINED) secrets.long.push(value);
  }
  const numeric = value.replace(/[^\d.-]/g, "");
  if (/\d/.test(numeric) && numeric.replace(/\D/g, "").length >= MIN_SHORT) {
    const number = Number(numeric);
    if (Number.isFinite(number)) secrets.numbers.add(number);
  }
}

export function secretKey(key: string) {
  return SECRET_KEY.test(key.toLowerCase().replace(/[^a-z]/g, ""));
}

export function isSecretValue(value: unknown, secrets: Secrets) {
  if (typeof value === "string") {
    if (secrets.strings.has(value.trim())) return true;
    return secrets.long.some((secret) => value.includes(secret));
  }
  if (typeof value === "number") return secrets.numbers.has(value);
  return false;
}

function isElementLike(value: object) {
  return "$$typeof" in value || (typeof Node !== "undefined" && value instanceof Node);
}

export function redactedCopy(value: unknown, secrets: Secrets, key = "", depth = 0, seen = new WeakSet<object>()): unknown {
  if (typeof value === "function" || typeof value === "symbol") return undefined;
  if (value === null || typeof value !== "object") {
    if (value === undefined) return undefined;
    if (secrets.all || (key && secretKey(key)) || isSecretValue(value, secrets)) return REDACTED;
    return value;
  }
  if (isElementLike(value)) return "[element]";
  if (key && secretKey(key)) return REDACTED;
  if (value instanceof Date) return secrets.all ? REDACTED : value.toISOString();
  if (seen.has(value)) return "[circular]";
  if (depth >= COPY_DEPTH) return "[deep]";
  seen.add(value);
  try {
    if (Array.isArray(value)) return value.map((item) => redactedCopy(item, secrets, "", depth + 1, seen));
    if (value instanceof Map) {
      return [...value.entries()].map(([k, v]) => [redactedCopy(k, secrets, "", depth + 1, seen), redactedCopy(v, secrets, String(k), depth + 1, seen)]);
    }
    if (value instanceof Set) return [...value].map((item) => redactedCopy(item, secrets, "", depth + 1, seen));
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (typeof v === "function") continue;
      out[k] = redactedCopy(v, secrets, k, depth + 1, seen);
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

function typeName(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") {
    if (value instanceof Date) return "date";
    if (value instanceof Map) return "map";
    if (value instanceof Set) return "set";
    if (isElementLike(value)) return "element";
    return "object";
  }
  return typeof value;
}

function itemsShape(items: unknown[], depth: number): string {
  const head = items.slice(0, SHAPE_ITEMS);
  const objects = head.filter((item) => typeName(item) === "object") as Record<string, unknown>[];
  const others = [...new Set(head.filter((item) => typeName(item) !== "object").map((item) => shapeOf(item, depth)))];
  const parts = [...others];
  if (objects.length > 0) {
    const merged: Record<string, unknown> = {};
    for (const object of objects) {
      for (const [k, v] of Object.entries(object)) {
        if (!(k in merged) || merged[k] === undefined || merged[k] === null) merged[k] = v;
      }
    }
    parts.push(shapeOf(merged, depth));
  }
  return parts.join(" | ");
}

export function shapeOf(value: unknown, depth = 0): string {
  const type = typeName(value);
  if (type === "array") {
    const items = value as unknown[];
    return items.length === 0 ? "array(0)" : `array(${items.length}) of ${depth >= SHAPE_DEPTH ? "…" : itemsShape(items, depth + 1)}`;
  }
  if (type === "map" || type === "set") return `${type}(${(value as Map<unknown, unknown>).size})`;
  if (type !== "object") return type;
  const entries = Object.entries(value as object);
  if (depth >= SHAPE_DEPTH) return `{ ${entries.length} keys }`;
  const shown = entries.slice(0, SHAPE_KEYS).map(([k, v]) => `${k}: ${shapeOf(v, depth + 1)}`);
  if (entries.length > SHAPE_KEYS) shown.push(`…+${entries.length - SHAPE_KEYS}`);
  return `{ ${shown.join(", ")} }`;
}

function clip(value: unknown, depth: number): unknown {
  if (typeof value === "string") return value.length > STRING_MAX ? `${value.slice(0, STRING_MAX)}…` : value;
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    if (depth >= SAMPLE_DEPTH) return `[array(${value.length})]`;
    const head = value.slice(0, NESTED_ITEMS).map((item) => clip(item, depth + 1));
    return value.length > NESTED_ITEMS ? [...head, `…${value.length - NESTED_ITEMS} more`] : head;
  }
  if (depth >= SAMPLE_DEPTH) return "{…}";
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined) out[k] = clip(v, depth + 1);
  }
  return out;
}

export function summarize(value: unknown, secrets: Secrets): { shape: string; count?: number; sample: unknown } {
  const shape = shapeOf(value);
  if (Array.isArray(value)) {
    const head = redactedCopy(value.slice(0, SAMPLE_ITEMS), secrets) as unknown[];
    return { shape, count: value.length, sample: head.map((item) => clip(item, 1)) };
  }
  return { shape, sample: clip(redactedCopy(value, secrets), 0) };
}
