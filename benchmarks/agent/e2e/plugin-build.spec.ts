import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { expect, test } from "@playwright/test"
import { isCorrect } from "../harness/task.mjs"

type Tool = { name: string }
type Agent = Record<string, (input: unknown) => Promise<{ ok: boolean; value?: unknown; error?: unknown }>>

const task = [
  { target: "Project name", do: "fill", value: "Atlas" },
  { target: "Visibility", do: "choose", value: "Internal" },
  { target: "Priya Shah > Make admin", do: "press" },
  { target: "Tom Becker > Remove", do: "press" },
  { target: "Confirm", do: "press" },
  { target: "Email > Deploy failures", do: "toggle", value: true },
  { target: "Email > Weekly digest", do: "toggle", value: false },
  { target: "Save settings", do: "press" },
]

test("the production build with the plugin line has a working bridge on the unchanged Base UI screen", async ({ page }) => {
  const assets = path.join(import.meta.dirname, "../dist-agent-ui/assets")
  const code = readdirSync(assets)
    .filter((file) => file.endsWith(".js"))
    .map((file) => readFileSync(path.join(assets, file), "utf8"))
    .join("\n")
  expect(code).toContain("agentUI??=")
  expect(code).not.toContain("createBridge")

  await page.goto("/?screen=react-base-ui&agent")
  await page.waitForSelector("body[data-mounted]")
  const names = await page.evaluate(() => (window as unknown as { __agentTools: Tool[] }).__agentTools.map((tool) => tool.name))
  expect(names).toEqual(["run", "see_screen", "find"])
  const result = await page.evaluate((steps) => (window as unknown as { __agent: Agent }).__agent.operate({ steps }), task)
  expect(result.ok).toBe(true)
  const saved = await page.evaluate(() => (window as unknown as { __saved?: unknown[] }).__saved ?? [])
  expect(isCorrect(saved)).toBe(true)
})

test("run works in the production build under a strict content security policy that forbids eval", async ({ page }) => {
  await page.addInitScript(() => {
    const probe = window as unknown as { __violations: string[] }
    probe.__violations = []
    document.addEventListener("securitypolicyviolation", (event) =>
      probe.__violations.push(`${event.effectiveDirective} ${event.blockedURI}`)
    )
  })
  const violations = () => page.evaluate(() => (window as unknown as { __violations: string[] }).__violations.splice(0))
  const response = await page.goto("/?screen=react-base-ui&agent")
  expect(response?.headers()["content-security-policy"]).toBe("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'")
  await page.waitForSelector("body[data-mounted]")
  const script = `const on = (await find("Email", { kind: "switch", closed: true })).filter((item) => item.value === true)
for (const item of on) await toggle(item.target, false)
await press("Save settings")
return on.map((item) => item.name)`
  const result = await page.evaluate((script) => (window as unknown as { __agent: Agent }).__agent.run({ script }), script)
  expect(result.error).toBeUndefined()
  expect(result.value).toEqual(["Weekly digest", "Mentions"])
  const saved = await page.evaluate(() => (window as unknown as { __saved?: { email: unknown }[] }).__saved ?? [])
  expect(saved.map((settings) => settings.email)).toEqual([{ "deploy-failures": false, "weekly-digest": false, mentions: false }])
  expect(await violations()).toEqual([])

  await page.evaluate(() => setTimeout("window.__evalRan = true" as unknown as () => void, 0))
  await page.waitForTimeout(100)
  expect(await page.evaluate(() => (window as unknown as { __evalRan?: boolean }).__evalRan)).toBeUndefined()
  expect(await violations()).toEqual(["script-src eval"])
})
