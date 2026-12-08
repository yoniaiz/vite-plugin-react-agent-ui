import { describe, expect, test } from "vitest";
import { createBox } from "./index.ts";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("async host calls", () => {
  test("a handed-in press() that returns a promise is awaited before the next line", async () => {
    const log: string[] = [];
    const box = await createBox({
      capabilities: {
        press: async (name: string) => {
          log.push(`start ${name}`);
          await delay(20);
          log.push(`end ${name}`);
          return `pressed ${name}`;
        },
        note: (text: string) => {
          log.push(text);
        },
      },
    });
    const result = await box.runScript(`
      const first = await press("Archive");
      note("after " + first);
      await press("Undo");
      note("done");
      return first;
    `);
    expect(result).toEqual({ value: "pressed Archive" });
    expect(log).toEqual(["start Archive", "end Archive", "after pressed Archive", "start Undo", "end Undo", "done"]);
    box.dispose();
  });

  test("conditions and loops over what was read return only the result", async () => {
    const toggles = [
      { name: "Weekly digest", on: true },
      { name: "Mentions", on: false },
      { name: "Replies", on: true },
    ];
    const box = await createBox({
      capabilities: {
        find: async () => toggles.map((toggle) => ({ ...toggle })),
        toggle: async (name: string) => {
          const found = toggles.find((toggle) => toggle.name === name);
          if (found) found.on = !found.on;
          return { name, on: found?.on };
        },
      },
    });
    const result = await box.runScript(`
      const turnedOff = [];
      for (const item of await find("Email")) {
        if (item.on) {
          await toggle(item.name);
          turnedOff.push(item.name);
        }
      }
      return turnedOff;
    `);
    expect(result).toEqual({ value: ["Weekly digest", "Replies"] });
    expect(toggles.every((toggle) => !toggle.on)).toBe(true);
    box.dispose();
  });

  test("a rejected host call becomes a catchable error in the box", async () => {
    const box = await createBox({
      capabilities: {
        press: async () => {
          throw new Error("No control named Send");
        },
      },
    });
    expect(await box.runScript(`try { await press("Send") } catch (error) { return error.message }`)).toEqual({
      value: "No control named Send",
    });
    expect(await box.runScript(`\nawait press("Send")`)).toMatchObject({ error: { message: "Error: No control named Send" } });
    box.dispose();
  });

  test("scripts on one box run one after another", async () => {
    const order: string[] = [];
    const box = await createBox({ capabilities: { wait: () => delay(10), note: (text: string) => order.push(text) } });
    await Promise.all([box.runScript(`await wait(); note("a")`), box.runScript(`note("b")`)]);
    expect(order).toEqual(["a", "b"]);
    box.dispose();
  });
});

describe("errors name the line", () => {
  test("a syntax error", async () => {
    const box = await createBox();
    expect(await box.runScript(`const a = 1;\nconst b = ;\nreturn a`)).toEqual({
      error: { message: "SyntaxError: unexpected token in expression: ';'", line: 2 },
    });
    box.dispose();
  });

  test("a runtime error", async () => {
    const box = await createBox({ capabilities: { page: { title: "Inbox" } } });
    expect(await box.runScript(`const title = page.title;\n\nreturn page.missing.length`)).toEqual({
      error: { message: "TypeError: cannot read property 'length' of undefined", line: 3 },
    });
    box.dispose();
  });

  test("an error after an await", async () => {
    const box = await createBox({ capabilities: { press: async () => "ok" } });
    expect(await box.runScript(`await press();\nawait press();\nundefinedName()`)).toEqual({
      error: { message: "ReferenceError: 'undefinedName' is not defined", line: 3 },
    });
    box.dispose();
  });

  test("a thrown value", async () => {
    const box = await createBox();
    expect(await box.runScript(`\nthrow new RangeError("too far")`)).toEqual({ error: { message: "RangeError: too far", line: 2 } });
    box.dispose();
  });
});

describe("values", () => {
  test("return values cross as plain data", async () => {
    const box = await createBox();
    expect(await box.runScript(`return { list: [1, "two", null, true], nested: { big: 10n }, missing: undefined }`)).toEqual({
      value: { list: [1, "two", null, true], nested: { big: 10n }, missing: undefined },
    });
    box.dispose();
  });

  test("a cyclic value keeps its shape", async () => {
    const box = await createBox();
    const result = (await box.runScript(`const node = { name: "root" }; node.self = node; return node`)) as { value: { self: unknown } };
    expect(result.value.self).toBe(result.value);
    box.dispose();
  });

  test("a returned box function can be called from the host", async () => {
    const box = await createBox();
    const result = (await box.runScript(`return (a, b) => a + b`)) as { value: (a: number, b: number) => number };
    expect(result.value(2, 3)).toBe(5);
    box.dispose();
  });
});

describe("pausing the clock and stopping a run", () => {
  test("time inside pauseClock does not count against the time limit", async () => {
    let box: Awaited<ReturnType<typeof createBox>> | undefined;
    box = await createBox({
      capabilities: { ask: () => box!.pauseClock(delay(400).then(() => "yes")), wait: () => delay(400) },
      budget: { timeMs: 250 },
    });
    expect(await box.runScript(`return await ask()`)).toEqual({ value: "yes" });
    expect(await box.runScript(`await wait(); return "late"`)).toMatchObject({ error: { message: "Time limit exceeded" } });
    box.dispose();
  });

  test("an abort signal stops a script that keeps calling the host, even one that catches every error", async () => {
    const controller = new AbortController();
    let calls = 0;
    const box = await createBox({
      capabilities: {
        call: () => {
          calls += 1;
          if (calls === 50) {
            controller.abort();
          }
          return Promise.reject(new Error("no more"));
        },
      },
    });
    const result = await box.runScript(`for (;;) { try { await call() } catch {} }`, { signal: controller.signal });
    expect(result).toMatchObject({ error: { message: "Stopped" } });
    expect(await box.runScript(`return 1`)).toEqual({ value: 1 });
    expect(await box.runScript(`return 2`, { signal: controller.signal })).toEqual({ error: { message: "Stopped" } });
    box.dispose();
  });
});
