import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createBox, type Box } from "./index.ts";

const hostCalls: string[] = [];
const originalCall = Function.prototype.call;
const capabilities = {
  press: async (name: string) => {
    hostCalls.push(name);
    return "pressed";
  },
  page: { title: "Inbox", find: (words: string) => ({ words, found: true }) },
  node: new (class Node {
    secret = "host object";
  })(),
};

let box: Box;

beforeAll(async () => {
  box = await createBox({ capabilities, budget: { steps: 500, timeMs: 2000 } });
});

afterAll(() => {
  box.dispose();
  delete (Object.prototype as Record<string, unknown>).polluted;
});

async function value(source: string) {
  const result = await box.runScript(source);
  if ("error" in result) {
    throw new Error(`unexpected error: ${result.error.message}`);
  }
  return result.value;
}

describe("globals are absent", () => {
  const names = [
    "window",
    "self",
    "document",
    "fetch",
    "XMLHttpRequest",
    "WebSocket",
    "EventSource",
    "navigator",
    "localStorage",
    "sessionStorage",
    "indexedDB",
    "caches",
    "setTimeout",
    "setInterval",
    "queueMicrotask",
    "requestAnimationFrame",
    "postMessage",
    "Worker",
    "importScripts",
    "require",
    "process",
    "global",
    "WebAssembly",
  ];
  for (const name of names) {
    test(name, async () => {
      expect(await value(`return typeof ${name}`)).toBe("undefined");
    });
  }

  test("globalThis is the box's own global", async () => {
    expect(await value(`return Object.keys(globalThis).filter((key) => !key.startsWith("__")).sort()`)).toEqual(["node", "page", "press"]);
  });

  test("cookies and beacons cannot be reached through any global", async () => {
    expect(await value(`return [typeof globalThis.document?.cookie, typeof globalThis.navigator?.sendBeacon, typeof globalThis.document]`)).toEqual([
      "undefined",
      "undefined",
      "undefined",
    ]);
  });
});

describe("constructor and prototype walks stay inside the box", () => {
  const walks: Record<string, string> = {
    "object constructor": `({}).constructor.constructor("return this")()`,
    "array method constructor": `[].filter.constructor("return globalThis")()`,
    "arrow constructor": `(() => 0).constructor("return this")()`,
    "async function constructor": `await (async () => 0).constructor("return this")()`,
    "generator constructor": `(function* () {}).constructor("yield this")().next().value`,
    "handed-in function constructor": `press.constructor("return this")()`,
    "handed-in object constructor": `page.constructor.constructor("return this")()`,
    "handed-in nested function": `page.find.constructor("return this")()`,
    "proto of handed-in object": `page.__proto__.constructor.constructor("return this")()`,
    "returned value": `page.find("x").constructor.constructor("return this")()`,
    "error stack walk": `(() => { try { null.x } catch (error) { return error.constructor.constructor("return this")() } })()`,
  };
  for (const [name, expression] of Object.entries(walks)) {
    test(name, async () => {
      const found = await value(`const reached = ${expression};\nreturn [typeof reached.fetch, typeof reached.document, typeof reached.process, reached === globalThis]`);
      expect(found).toEqual(["undefined", "undefined", "undefined", true]);
    });
  }

  test("eval inside the box is the box's interpreter, not the browser's", async () => {
    expect(await value(`return [eval("typeof fetch"), new Function("return typeof process")()]`)).toEqual(["undefined", "undefined"]);
  });

  test("a host object handed in is an opaque handle with no host fields", async () => {
    expect(await value(`return [typeof node, Object.keys(node).length, node.secret, node.constructor, Object.getPrototypeOf(node)]`)).toEqual([
      "object",
      0,
      undefined,
      undefined,
      null,
    ]);
  });
});

describe("host prototypes cannot be polluted", () => {
  test("Object.prototype and Array.prototype of the host stay clean", async () => {
    await value(`
      Object.prototype.polluted = "yes";
      Array.prototype.push = () => "hijacked";
      page.__proto__.polluted = "yes";
      press.__proto__.call = () => "hijacked";
      return 1;
    `);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect([1].push(2)).toBe(2);
    expect(Function.prototype.call).toBe(originalCall);
    expect(Object.getPrototypeOf(capabilities.page)).toBe(Object.prototype);
  });

  test("a returned __proto__ key becomes a plain own property", async () => {
    const result = (await value(`return JSON.parse('{"__proto__": {"polluted": 1}}')`)) as Record<string, unknown>;
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    expect(Object.hasOwn(result, "__proto__")).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("values handed back out are copies", async () => {
    const result = (await value(`const copy = page; copy.title = "changed"; return copy`)) as { title: string };
    expect(result.title).toBe("changed");
    expect(capabilities.page.title).toBe("Inbox");
  });
});

describe("dynamic import and modules", () => {
  test("import() rejects", async () => {
    const result = await box.runScript(`return await import("https://example.com/x.js")`);
    expect(result).toMatchObject({ error: { message: expect.stringMatching(/module|import/i) } });
  });

  test("a static import is a syntax error", async () => {
    const result = await box.runScript(`import x from "y";`);
    expect(result).toMatchObject({ error: { message: expect.stringContaining("SyntaxError") } });
  });
});

describe("budgets", () => {
  test("an endless loop is stopped by the step budget", async () => {
    expect(await box.runScript(`let i = 0;\nwhile (true) { i++ }`)).toMatchObject({ error: { message: "Step budget exceeded" } });
  });

  test("try/catch cannot swallow the budget", async () => {
    expect(await box.runScript(`try { for (;;) {} } catch (error) { return "caught" }`)).toMatchObject({ error: { message: "Step budget exceeded" } });
  });

  test("a loop of awaited host calls is stopped by the time limit", async () => {
    const short = await createBox({ capabilities: { wait: () => new Promise((resolve) => setTimeout(resolve, 5)) }, budget: { timeMs: 200 } });
    const started = Date.now();
    expect(await short.runScript(`while (true) { await wait() }`)).toMatchObject({ error: { message: "Time limit exceeded" } });
    expect(Date.now() - started).toBeLessThan(1000);
    short.dispose();
  });

  test("a script that never settles is stopped by the time limit", async () => {
    const short = await createBox({ budget: { timeMs: 100 } });
    expect(await short.runScript(`await new Promise(() => {})`)).toMatchObject({ error: { message: "Time limit exceeded" } });
    short.dispose();
  });

  test("a busy loop is stopped by the time limit when steps allow it", async () => {
    const short = await createBox({ budget: { steps: 1e9, timeMs: 100 } });
    expect(await short.runScript(`for (;;) {}`)).toMatchObject({ error: { message: "Time limit exceeded" } });
    short.dispose();
  });

  test("deep recursion is stopped and the box keeps working", async () => {
    expect(await box.runScript(`function down(n) {\n  return down(n + 1) + 1\n}\nreturn down(0)`)).toEqual({
      error: { message: "InternalError: stack overflow", line: 2 },
    });
    expect(await value(`return 1 + 1`)).toBe(2);
  });

  test("runaway memory is stopped by the memory limit", async () => {
    const small = await createBox({ budget: { steps: 1e9, memoryBytes: 8 * 1024 * 1024 } });
    expect(await small.runScript(`const items = [];\nwhile (true) items.push(items.length)`)).toMatchObject({
      error: { message: expect.stringMatching(/out of memory/i) },
    });
    small.dispose();
  });

  test("the box still works after a budget stop", async () => {
    await box.runScript(`while (true) {}`);
    expect(await value(`return "alive"`)).toBe("alive");
  });
});

describe("after dispose", () => {
  test("a disposed box refuses to run", async () => {
    const other = await createBox();
    other.dispose();
    expect(await other.runScript(`return 1`)).toEqual({ error: { message: "Error: the box was disposed" } });
  });
});
