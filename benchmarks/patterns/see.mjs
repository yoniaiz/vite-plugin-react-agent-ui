import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { chromium } from "@playwright/test"
import { openScreen, startLab } from "./lab.mjs"

const out = path.join(import.meta.dirname, "results", `${new Date().toISOString().slice(0, 10)}-see`)
mkdirSync(out, { recursive: true })
const lab = await startLab()
const browser = await chromium.launch({ headless: true })
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page: first } = await openScreen(context, lab.base, "/")
  const screens = await first.evaluate(() => window.__lab.screens())
  await first.close()
  for (const screen of screens) {
    const { page, errors } = await openScreen(context, lab.base, screen.path)
    const answer = await page.evaluate(() => window.agentUI.call("see_screen", {}))
    writeFileSync(path.join(out, `${screen.id}.json`), JSON.stringify({ errors, answer }, null, 2))
    console.log(`${screen.id}: ${JSON.stringify(answer).length} chars, page errors ${errors.length}`)
    await page.close()
  }
} finally {
  await browser.close()
  lab.stop()
}
console.log(out)
process.exit(0)
