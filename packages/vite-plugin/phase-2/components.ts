import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import type { Vocabulary } from "@agent-ui/code-reader"

type TableEntry = { name: string; module: string; default: boolean }

const SOURCE_FILE = /\.[cm]?[jt]sx?$/
const SKIPPED_DIRS = new Set(["node_modules", "dist", "build", "coverage", "test-results", "playwright-report"])
const NAMED_IMPORTS = /import\s+(type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g
const PACKAGE = /^(?:@[\w.-]+\/)?[\w][\w.-]*(?:\/[\w.@-]+)*$/
const HOOK = /^use[A-Z0-9]\w*$/
const OWN_HOOK_MODULES = /^react(?:-dom)?(?:\/|$)/
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

function sourceFiles(dir: string, skip: Set<string>, into: string[] = []): string[] {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return into
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!entry.name.startsWith(".") && !SKIPPED_DIRS.has(entry.name) && !skip.has(full)) sourceFiles(full, skip, into)
    } else if (SOURCE_FILE.test(entry.name) && !/\.config\.[cm]?[jt]s$/.test(entry.name)) {
      into.push(full)
    }
  }
  return into
}

function packageHooks(root: string, skip: string[] = []): Record<string, string> {
  const hooks: Record<string, string> = {}
  for (const file of sourceFiles(root, new Set(skip.map((dir) => path.resolve(root, dir))))) {
    const code = readFileSync(file, "utf8")
    for (const [, typeOnly, names, module] of code.matchAll(NAMED_IMPORTS)) {
      if (typeOnly || !PACKAGE.test(module!) || OWN_HOOK_MODULES.test(module!)) continue
      for (const part of names!.split(",")) {
        const item = part.trim()
        if (item.startsWith("type ")) continue
        const [imported] = item.split(/\s+as\s+/)
        if (imported && HOOK.test(imported)) hooks[imported] ??= module!
      }
    }
  }
  return Object.fromEntries(Object.entries(hooks).sort(([a], [b]) => a.localeCompare(b)))
}

function exportOf(file: string, name: string): "named" | "default" | null {
  let code: string
  try {
    code = readFileSync(file, "utf8")
  } catch {
    return null
  }
  if (new RegExp(`export\\s+(?:(?:async\\s+)?function\\*?|const|let|var|class)\\s+${name}\\b`).test(code)) return "named"
  if (new RegExp(`export\\s*\\{[^}]*\\b${name}\\b(?!\\s+as\\b)[^}]*\\}`).test(code)) return "named"
  if (new RegExp(`export\\s+default\\s+(?:(?:async\\s+)?function\\s+|class\\s+)?(?:[\\w.]+\\()*${name}\\b`).test(code)) return "default"
  return null
}

function tableEntries(vocabulary: Vocabulary, root: string): TableEntry[] {
  const seen = new Set<string>()
  const entries: TableEntry[] = []
  for (const component of vocabulary.components) {
    if (component.name.includes(".") || component.screen || seen.has(component.name) || !IDENTIFIER.test(component.name)) continue
    if (component.source === "package" && component.module && PACKAGE.test(component.module)) {
      seen.add(component.name)
      entries.push({ name: component.name, module: component.module, default: false })
    } else if (component.source === "app" && component.file) {
      const file = path.resolve(root, component.file)
      const kind = exportOf(file, component.name)
      if (!kind) continue
      seen.add(component.name)
      entries.push({ name: component.name, module: file, default: kind === "default" })
    }
  }
  return entries
}

function componentsModule(entries: TableEntry[], hooks: Record<string, string>): string {
  const modules = [...new Set([...entries.map((entry) => entry.module), ...Object.values(hooks)])]
  const alias = new Map(modules.map((module, index) => [module, `m${index}`]))
  const member = (module: string, name: string) => `${alias.get(module)}.${name}`
  const components = entries.map(
    (entry) =>
      `${JSON.stringify(entry.name)}: ${entry.default ? `${alias.get(entry.module)}.default` : member(entry.module, entry.name)}`
  )
  const hookEntries = Object.entries(hooks).map(([name, module]) => `${JSON.stringify(name)}: ${member(module, name)}`)
  const present = "(table) => Object.fromEntries(Object.entries(table).filter(([, value]) => value != null))"
  return [
    ...modules.map((module) => `import * as ${alias.get(module)} from ${JSON.stringify(module)};`),
    `const present = ${present};`,
    `export const components = present({ ${components.join(", ")} });`,
    `export const hooks = present({ ${hookEntries.join(", ")} });`,
  ].join("\n")
}

export { componentsModule, packageHooks, tableEntries, type TableEntry }
