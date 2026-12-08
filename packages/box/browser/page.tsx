import { createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { createBox } from "../src/index.ts";

type Results = Record<string, unknown>;

const violations: string[] = [];
document.addEventListener("securitypolicyviolation", (event) => {
  violations.push(`${event.violatedDirective} ${event.blockedURI}`);
});

const results: Results = { violations };
const pressed: string[] = [];
const reported: number[] = [];

try {
  results.pageEval = String((0, eval)("1 + 1"));
} catch (error) {
  results.pageEval = `blocked: ${(error as Error).name}`;
}
await new Promise((resolve) => setTimeout(resolve, 0));
results.evalViolations = violations.splice(0);

const box = await createBox({
  capabilities: {
    useState,
    report: (n: number) => reported.push(n),
    press: async (name: string) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      pressed.push(name);
      return `pressed ${name}`;
    },
  },
  budget: { steps: 2000 },
});

results.script = await box.runScript(`const a = await press("Archive");\nconst b = await press("Undo");\nreturn [a, b]`);
results.pressed = [...pressed];
results.syntaxError = await box.runScript(`const ok = 1;\nconst broken = ;`);
results.runtimeError = await box.runScript(`\n\nreturn missing.value`);
results.endlessLoop = await box.runScript(`while (true) {}`);
results.deepRecursion = await box.runScript(`function down(n) {\n  return down(n + 1) + 1\n}\nreturn down(0)`);
results.afterStops = await box.runScript(`return "alive"`);
results.escapes = await box.runScript(`return {
  globals: [typeof window, typeof document, typeof fetch, typeof XMLHttpRequest, typeof WebSocket, typeof navigator, typeof localStorage, typeof setTimeout, typeof WebAssembly],
  walk: (() => { const g = ({}).constructor.constructor("return this")(); return [typeof g.document, typeof g.fetch] })(),
  hostWalk: (() => { const g = press.constructor("return this")(); return [typeof g.document, typeof g.fetch] })(),
}`);
results.dynamicImport = await box.runScript(`return await import("/page.js")`);

const defined = box.defineComponent(`
function Counter({ label }) {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => { report(count + 1); setCount(count + 1) }}>
      {label}: {count}
    </button>
  );
}`);
if ("error" in defined) {
  results.component = defined;
} else {
  createRoot(document.getElementById("root")!).render(createElement(defined.value, { label: "Clicks" }));
  results.component = "rendered";
}

Object.assign(window, { __results: results, __reported: reported });
