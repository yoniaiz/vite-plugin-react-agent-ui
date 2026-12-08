import { spawn } from "node:child_process"
import path from "node:path"

const LAB = path.join(import.meta.dirname, "..", "..", "apps", "pattern-lab")
const PORT = 6831
const BASE = `http://localhost:${PORT}`
const START_TRIES = 240
const START_WAIT_MS = 500

async function answers(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
    return response.ok
  } catch {
    return false
  }
}

async function startLab(log = console.log) {
  if (await answers(BASE)) throw new Error(`Port ${PORT} is already taken; stop what holds it first.`)
  log(`pattern lab: starting on ${BASE}`)
  const child = spawn(path.join(LAB, "node_modules", ".bin", "vite"), ["--port", String(PORT), "--strictPort"], {
    cwd: LAB,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  })
  let output = ""
  child.stdout.on("data", (chunk) => (output = (output + chunk).slice(-4000)))
  child.stderr.on("data", (chunk) => (output = (output + chunk).slice(-4000)))
  const stop = () => {
    try {
      process.kill(-child.pid, "SIGTERM")
    } catch {}
  }
  for (let tries = 0; tries < START_TRIES; tries++) {
    if (child.exitCode !== null) throw new Error(`The lab exited while starting:\n${output}`)
    if (await answers(BASE)) return { base: BASE, stop, output: () => output }
    await new Promise((resolve) => setTimeout(resolve, START_WAIT_MS))
  }
  stop()
  throw new Error(`The lab did not answer on ${BASE} within 2 minutes:\n${output}`)
}

async function openScreen(context, base, screenPath) {
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(String(error?.message ?? error).split("\n")[0]))
  await page.goto(`${base}${screenPath}`)
  await page.waitForFunction(() => Boolean(window.agentUI?.call && window.__lab), null, { timeout: 60_000 })
  await page.waitForLoadState("networkidle").catch(() => {})
  await page.waitForTimeout(500)
  return { page, errors }
}

export { BASE, openScreen, startLab }
