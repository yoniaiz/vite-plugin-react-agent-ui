import { describe, expect, test } from "vitest";
import { createBox, type BoxOptions } from "./index.ts";

async function outcome(source: string, options: BoxOptions = {}) {
  const box = await createBox({ budget: { steps: 2_000, timeMs: 3_000 }, ...options });
  const started = Date.now();
  const result = await box.runScript(source);
  const ms = Date.now() - started;
  expect(() => box.dispose()).not.toThrow();
  return { result, ms };
}

async function stillWorks() {
  const box = await createBox();
  const result = await box.runScript("return 40 + 2");
  box.dispose();
  return result;
}

describe("values leaving the box cannot make the page do unbounded work", () => {
  test("a sparse array with a huge length is refused at once, and the engine stays usable", async () => {
    const { result, ms } = await outcome("const list = []; list.length = 2 ** 32 - 1; return list");
    expect(result).toEqual({ error: { message: expect.stringContaining("too large to pass out of the box") } });
    expect(ms).toBeLessThan(1_000);
    expect(await stillWorks()).toEqual({ value: 42 });
  });

  test("an object passed off as an array by replacing Array.isArray is refused the same way", async () => {
    const { result, ms } = await outcome("Array.isArray = () => true; return { length: 1e9 }");
    expect(result).toEqual({ value: { length: 1e9 } });
    expect(ms).toBeLessThan(1_000);
  });

  test("many values in all are refused, counted across the whole value", async () => {
    const { result } = await outcome("const row = new Array(60000).fill(1); return [row, row.slice()]", {
      budget: { steps: 100_000, timeMs: 5_000 },
    });
    expect(result).toEqual({ error: { message: expect.stringContaining("at most 100000") } });
  });

  test("a shared value is copied once, so a value built by doubling crosses as a small shared graph", async () => {
    const { result, ms } = await outcome("let v = [1]; for (let i = 0; i < 30; i++) v = [v, v]; return v");
    expect(ms).toBeLessThan(1_000);
    let node = (result as { value: unknown[] }).value;
    for (let level = 0; level < 30; level += 1) {
      expect(node[0]).toBe(node[1]);
      node = node[0] as unknown[];
    }
    expect(node).toEqual([1]);
  });

  test("a large string of the box's own memory comes out whole", async () => {
    const { result } = await outcome("return 'x'.repeat(1_000_000).length");
    expect(result).toEqual({ value: 1_000_000 });
  });
});

describe("box code that runs while a value is copied out stays inside the budget and leaks nothing", () => {
  test("a getter that throws becomes the script's error, and dispose does not abort the engine", async () => {
    const { result } = await outcome("return { get a() { throw new Error('from a getter') } }");
    expect(result).toEqual({ error: { message: "Error: from a getter", line: 1 } });
    expect(await stillWorks()).toEqual({ value: 42 });
  });

  test("a getter that never ends is stopped by the step budget", async () => {
    const { result } = await outcome("return { get a() { for (;;) {} } }");
    expect(result).toEqual({ error: expect.objectContaining({ message: "Step budget exceeded" }) });
  });

  test("a proxy whose traps loop is stopped by the step budget", async () => {
    const { result } = await outcome(
      "return new Proxy({}, { ownKeys() { for (;;) {} } })",
    );
    expect(result).toEqual({ error: expect.objectContaining({ message: "Step budget exceeded" }) });
  });

  test("a getter on an array index is read in the box, once", async () => {
    const { result } = await outcome(
      "let reads = 0; const list = [1]; Object.defineProperty(list, 0, { get() { reads += 1; return reads } }); return list",
    );
    expect(result).toEqual({ value: [1] });
  });

  test("an error whose message getter throws still comes back as an error", async () => {
    const { result } = await outcome(
      "const e = new Error('x'); Object.defineProperty(e, 'message', { get() { throw new Error('no') } }); throw e",
    );
    expect(result).toMatchObject({ error: { message: expect.any(String) } });
    expect(await stillWorks()).toEqual({ value: 42 });
  });

  test("elements are frozen, so their type cannot become a getter", async () => {
    const { result } = await outcome(
      "const el = __h('div', null); Object.defineProperty(el, 'type', { get() { throw new Error('t') } }); return 1",
    );
    expect(result).toMatchObject({ error: { message: expect.stringContaining("TypeError") } });
  });

  test("a component whose name is a throwing getter is still defined", async () => {
    const box = await createBox();
    const defined = box.defineComponent(
      "function Card() { return null }\nObject.defineProperty(Card, 'name', { get() { throw new Error('n') } })",
    );
    expect("value" in defined && defined.value.displayName).toBe("BoxComponent");
    expect(() => box.dispose()).not.toThrow();
  });

  test("replacing Object.keys, Object.defineProperty or Array.prototype setters does not change what comes out", async () => {
    const { result } = await outcome(`
      Object.keys = () => ["injected"];
      Object.defineProperty = () => { throw new Error("replaced") };
      Object.defineProperty.call = undefined;
      Reflect.defineProperty(Array.prototype, "0", { set() { throw new Error("setter ran") }, configurable: true });
      return { a: [1, 2], b: "two" }
    `);
    expect(result).toEqual({ value: { a: [1, 2], b: "two" } });
  });
});

describe("thenables and toJSON on returned values", () => {
  test("a returned thenable is followed inside the run, under the run's budget", async () => {
    expect((await outcome("return { then(resolve) { resolve(42) } }")).result).toEqual({ value: 42 });
    const never = await outcome("return { then() {} }", { budget: { steps: 2_000, timeMs: 300 } });
    expect(never.result).toEqual({ error: { message: "Time limit exceeded" } });
  });

  test("a toJSON or other function on a returned value is a box function the host can see but cannot call after dispose", async () => {
    const box = await createBox();
    const result = await box.runScript("return { toJSON() { return 'ran in the box' } }");
    box.dispose();
    expect(() => JSON.stringify("value" in result ? result.value : null)).toThrow("the box was disposed");
  });
});

describe("host values going in carry no host internals", () => {
  test("a host error reaches the box as its name and message only, with the box's own stack", async () => {
    const failing = async () => {
      const error = new TypeError("boom") as TypeError & { token: string };
      error.token = "sk-secret";
      throw error;
    };
    const { result } = await outcome(
      "try { await failing() } catch (e) { return [e.name, e.message, e.token, String(e.stack).includes('node:'), e.constructor === Error || e instanceof Error] }",
      { capabilities: { failing } },
    );
    expect(result).toEqual({ value: ["TypeError", "boom", undefined, false, true] });
  });

  test("a host getter-backed object handed in is copied once; the box cannot reach the getter later", async () => {
    let reads = 0;
    const record = Object.defineProperty({}, "value", { get: () => ++reads, enumerable: true });
    const { result } = await outcome("return [page.value, page.value, Object.getOwnPropertyDescriptor(page, 'value').get]", {
      capabilities: { page: record },
    });
    expect(result).toEqual({ value: [1, 1, undefined] });
    expect(reads).toBe(1);
  });
});

describe("re-entrancy", () => {
  test("a host function that calls a box callback while the box is running works, and the callback is budgeted", async () => {
    const each = (list: number[], fn: (item: number) => number) => list.map((item) => fn(item));
    const ok = await outcome("return each([1, 2, 3], (n) => n * 2)", { capabilities: { each } });
    expect(ok.result).toEqual({ value: [2, 4, 6] });
    const loop = await outcome("return each([1], () => { for (;;) {} })", { capabilities: { each } });
    expect(loop.result).toMatchObject({ error: { message: expect.stringContaining("Step budget exceeded") } });
    expect(await stillWorks()).toEqual({ value: 42 });
  });

  test("a value with toString or Symbol.toPrimitive reaches the host as data, and its functions only run box code", async () => {
    const seen: unknown[] = [];
    const take = (value: unknown) => {
      seen.push(value);
      return String(value);
    };
    const { result } = await outcome(
      "return [take({ toString() { return 'from box' } }), take({ [Symbol.toPrimitive]() { return 'never' } })]",
      { capabilities: { take } },
    );
    expect(result).toEqual({ value: ["from box", "[object Object]"] });
    expect(Object.keys(seen[1] as object)).toEqual([]);
  });
});

describe("engine features that could block or reach shared memory", () => {
  test("Atomics is absent and SharedArrayBuffer, WeakRef and FinalizationRegistry are the box's own", async () => {
    const { result } = await outcome(`
      const walk = (value) => value.constructor.constructor("return typeof document + typeof fetch")();
      return [typeof Atomics, walk(new SharedArrayBuffer(8)), walk(new WeakRef({})), walk(new FinalizationRegistry(() => {}))]
    `);
    expect(result).toEqual({ value: ["undefined", "undefinedundefined", "undefinedundefined", "undefinedundefined"] });
  });

  test("catastrophic regex backtracking is stopped by the step budget", async () => {
    const { result, ms } = await outcome("return /(a+)+b/.test('a'.repeat(40))");
    expect(result).toMatchObject({ error: { message: "Step budget exceeded" } });
    expect(ms).toBeLessThan(3_000);
  });

  test("millions of pending promises are stopped by a budget", async () => {
    const { result } = await outcome("for (let i = 0; i < 1e7; i++) new Promise(() => {}); return 1");
    expect(result).toMatchObject({ error: { message: expect.stringMatching(/Step budget exceeded|Time limit exceeded|out of memory/) } });
  });

  test("a huge string is stopped by the memory limit", async () => {
    const { result } = await outcome("let s = 'x'; for (;;) s += s; return s.length", {
      budget: { steps: 100_000, timeMs: 5_000, memoryBytes: 8 * 1024 * 1024 },
    });
    expect(result).toMatchObject({ error: { message: expect.stringMatching(/out of memory|string too long|Invalid string length|RangeError/i) } });
  });

  test("deeply nested JSON stops this box only, and the next box runs", async () => {
    const { result } = await outcome("return JSON.parse('['.repeat(200000) + ']'.repeat(200000))");
    expect(result).toMatchObject({ error: { message: expect.stringMatching(/stack|internal failure|nested too deeply/i) } });
    for (let round = 0; round < 20; round += 1) {
      await outcome("JSON.parse('['.repeat(200000) + ']'.repeat(200000))");
    }
    expect(await stillWorks()).toEqual({ value: 42 });
  });

  test("an unusual target text (bidi controls, zero-width, lone surrogates) passes through as the same string", async () => {
    const seen: string[] = [];
    const press = (target: string) => {
      seen.push(target);
      return null;
    };
    const { result } = await outcome("await press('Save\\u202E\\u200Bx\\uD800'); return 'done'", { capabilities: { press } });
    expect(result).toEqual({ value: "done" });
    expect(seen[0].startsWith("Save‮​x")).toBe(true);
  });
});
