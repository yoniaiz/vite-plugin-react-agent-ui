import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { build, type Rolldown } from "vite"

type Inputs = { mode: string; core?: string; files: string[]; dir?: string }

const CORE_FILE = fileURLToPath(new URL("./core.ts", import.meta.url))
const READINESS_FILE = fileURLToPath(new URL("./readiness-page.ts", import.meta.url))
const PACKAGE_DIR = path.dirname(path.dirname(CORE_FILE))
const ENTRY_NAME = "core.js"
const READINESS_NAME = "readiness.js"
const INPUTS_FILE = "inputs.json"
const KEEP_OLD_MS = 24 * 60 * 60 * 1000
const EXTERNAL = /^react(-dom)?(\/|$)/
const SUCRASE_PARSER = /^sucrase\/dist\/parser\//
const SUCRASE_ESM_PARSER = "sucrase/dist/esm/parser/"
const DOM_TESTING = /^@testing-library\/dom$/
const PREBUILT_DIR = fileURLToPath(new URL("./bridge/", import.meta.url))

function signature(mode: string, files: string[]): string | null {
  const hash = createHash("sha256").update(`${mode}\n${CORE_FILE}`)
  for (const file of [...files].sort()) {
    let stat
    try {
      stat = statSync(file)
    } catch {
      return null
    }
    hash.update(`\n${file}\t${stat.size}\t${stat.mtimeMs}`)
  }
  return hash.digest("hex").slice(0, 16)
}

function previousInputs(base: string, mode: string, core = CORE_FILE): string[] | null {
  try {
    const inputs = JSON.parse(readFileSync(path.join(base, INPUTS_FILE), "utf8")) as Inputs[]
    return inputs.find((entry) => entry.mode === mode && entry.core === core)?.files ?? null
  } catch {
    return null
  }
}

function prune(base: string, inputs: Inputs[]) {
  const kept = new Set(inputs.map((entry) => entry.dir))
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory() || kept.has(entry.name)) continue
    const dir = path.join(base, entry.name)
    try {
      if (Date.now() - statSync(dir).mtimeMs > KEEP_OLD_MS) rmSync(dir, { recursive: true, force: true })
    } catch {}
  }
}

function saveInputs(base: string, mode: string, files: string[], dir: string) {
  let inputs: Inputs[] = []
  try {
    inputs = JSON.parse(readFileSync(path.join(base, INPUTS_FILE), "utf8")) as Inputs[]
  } catch {}
  inputs = [...inputs.filter((entry) => entry.mode !== mode || entry.core !== CORE_FILE), { mode, core: CORE_FILE, files, dir }]
  writeFileSync(path.join(base, INPUTS_FILE), JSON.stringify(inputs))
  prune(base, inputs)
}

function moduleFiles(output: Rolldown.RolldownOutput): string[] {
  const files = new Set<string>()
  for (const item of output.output) {
    if (item.type !== "chunk") continue
    for (const id of item.moduleIds) if (path.isAbsolute(id)) files.add(id.split("?")[0]!)
  }
  return [...files]
}

async function bundleRuntime(cacheDir: string, mode: "development" | "production"): Promise<{ core: string; readiness: string | null }> {
  const dir = existsSync(path.join(PREBUILT_DIR, ENTRY_NAME)) ? PREBUILT_DIR : await bundled(cacheDir, mode)
  return { core: path.join(dir, ENTRY_NAME), readiness: mode === "development" ? path.join(dir, READINESS_NAME) : null }
}

async function writeRuntime(outDir: string, mode: "development" | "production", withReadiness: boolean): Promise<Rolldown.RolldownOutput> {
  const domStub = fileURLToPath(import.meta.resolve("@agent-ui/bridge/dom-stub"))
  const result = await build({
    configFile: false,
    envFile: false,
    root: PACKAGE_DIR,
    publicDir: false,
    logLevel: "silent",
    mode,
    define: { "process.env.NODE_ENV": JSON.stringify(mode) },
    resolve: {
      alias: [
        { find: SUCRASE_PARSER, replacement: SUCRASE_ESM_PARSER },
        { find: DOM_TESTING, replacement: domStub },
      ],
    },
    build: {
      outDir,
      emptyOutDir: true,
      write: true,
      minify: false,
      copyPublicDir: false,
      reportCompressedSize: false,
      lib: {
        entry: withReadiness ? { core: CORE_FILE, readiness: READINESS_FILE } : { core: CORE_FILE },
        formats: ["es"],
        fileName: (_format, name) => `${name}.js`,
      },
      rolldownOptions: {
        external: (id) => EXTERNAL.test(id),
        output: { chunkFileNames: "[name]-[hash].js" },
      },
    },
  })
  return (Array.isArray(result) ? result[0] : result) as Rolldown.RolldownOutput
}

async function bundled(cacheDir: string, mode: "development" | "production"): Promise<string> {
  const base = path.join(cacheDir, "agent-ui")
  const known = previousInputs(base, mode)
  const knownSignature = known && signature(mode, known)
  if (knownSignature && existsSync(path.join(base, knownSignature, ENTRY_NAME))) return path.join(base, knownSignature)

  const temp = path.join(base, `build-${process.pid}-${Date.now().toString(36)}`)
  mkdirSync(base, { recursive: true })
  const output = await writeRuntime(temp, mode, mode === "development")
  const files = moduleFiles(output)
  const done = signature(mode, files) ?? Date.now().toString(36)
  const target = path.join(base, done)
  if (existsSync(path.join(target, ENTRY_NAME))) rmSync(temp, { recursive: true, force: true })
  else {
    rmSync(target, { recursive: true, force: true })
    renameSync(temp, target)
  }
  saveInputs(base, mode, files, done)
  return target
}

export { bundleRuntime, previousInputs, writeRuntime }
