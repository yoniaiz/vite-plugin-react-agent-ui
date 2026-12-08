import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { afterEach, expect, test } from "vitest"
import { bundleRuntime, previousInputs } from "./bundle.ts"

const CORE_FILE = fileURLToPath(new URL("./core.ts", import.meta.url))
const made: string[] = []

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true })
})

test("a bundle built from another copy of the plugin is not reused", () => {
  const base = mkdtempSync(path.join(tmpdir(), "agent-ui-bundle-"))
  made.push(base)
  const other = { mode: "development", core: "/elsewhere/packages/vite-plugin/src/core.ts", files: ["/elsewhere/packages/bridge/src/index.ts"], dir: "a" }
  writeFileSync(path.join(base, "inputs.json"), JSON.stringify([other]))
  expect(previousInputs(base, "development")).toBeNull()

  const own = { mode: "development", core: CORE_FILE, files: [CORE_FILE], dir: "b" }
  writeFileSync(path.join(base, "inputs.json"), JSON.stringify([other, own]))
  expect(previousInputs(base, "development")).toEqual([CORE_FILE])
})

test("the runtime bundle carries user-event without @testing-library/dom", async () => {
  const base = mkdtempSync(path.join(tmpdir(), "agent-ui-bundle-"))
  made.push(base)
  const { core } = await bundleRuntime(base, "production")
  const dir = path.dirname(core)
  const code = readdirSync(dir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(path.join(dir, file), "utf8"))
    .join("\n")
  expect(code).toContain("pointerEventsCheck")
  expect(code).not.toContain("prettyDOM")
}, 60_000)
