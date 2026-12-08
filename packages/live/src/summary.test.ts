import { describe, expect, it } from "vitest";
import { addSecretText, emptySecrets, redactedCopy, REDACTED, secretKey, shapeOf, summarize } from "./summary.ts";

const rows = Array.from({ length: 1000 }, (_, i) => ({
  id: `t_${i}`,
  description: `Payment ${i} `.repeat(i === 0 ? 20 : 1),
  amount: i * 1.5,
  tags: ["a", "b", "c"],
  meta: { source: "card", nested: { deep: true } },
}));

describe("summaries", () => {
  it("gives shape plus the first few items for a large array, never the whole array", () => {
    const summary = summarize(rows, emptySecrets());
    expect(summary.count).toBe(1000);
    expect(summary.shape).toBe(
      "array(1000) of { id: string, description: string, amount: number, tags: array(3) of …, meta: { 2 keys } }",
    );
    expect(summary.sample).toHaveLength(3);
    const first = (summary.sample as Record<string, unknown>[])[0];
    expect(String(first.description).length).toBeLessThanOrEqual(81);
    expect(first.tags).toEqual(["a", "b", "…1 more"]);
    expect(JSON.stringify(summary).length).toBeLessThan(800);
  });

  it("describes objects, primitives and mixed arrays", () => {
    expect(shapeOf({ name: "x", count: 2, when: new Date(0), list: [] })).toBe("{ name: string, count: number, when: date, list: array(0) }");
    expect(shapeOf([1, "a", null])).toBe("array(3) of number | string | null");
    expect(summarize("hello", emptySecrets())).toEqual({ shape: "string", sample: "hello" });
  });
});

describe("secrets", () => {
  it("treats password, token and card fields as secret by name", () => {
    for (const key of ["password", "newPassword", "cardNumber", "card_number", "apiKey", "accessToken", "cvc"]) expect(secretKey(key)).toBe(true);
    for (const key of ["name", "email", "amount", "cardholder", "status"]) expect(secretKey(key)).toBe(false);
  });

  it("redacts secret fields and values seen in secret places, at any depth", () => {
    const secrets = emptySecrets();
    addSecretText(secrets, "  s3cret-value  ");
    addSecretText(secrets, "$1,234.50");
    const copy = redactedCopy(
      { profile: { name: "Ada", password: "hunter22", cardNumber: "4242" }, notes: ["has s3cret-value inside", "fine"], total: 1234.5, n: 1 },
      secrets,
    );
    expect(copy).toEqual({
      profile: { name: "Ada", password: REDACTED, cardNumber: REDACTED },
      notes: [REDACTED, "fine"],
      total: REDACTED,
      n: 1,
    });
  });

  it("redacts every value when the whole place is secret, and keeps the structure", () => {
    const secrets = { ...emptySecrets(), all: true };
    expect(redactedCopy([{ a: 1, b: "x" }], secrets)).toEqual([{ a: REDACTED, b: REDACTED }]);
    expect(summarize([{ a: 1 }], secrets).sample).toEqual([{ a: REDACTED }]);
  });

  it("drops functions and copes with cycles", () => {
    const value: Record<string, unknown> = { run: () => 1, name: "x" };
    value.self = value;
    expect(redactedCopy(value, emptySecrets())).toEqual({ name: "x", self: "[circular]" });
  });
});
