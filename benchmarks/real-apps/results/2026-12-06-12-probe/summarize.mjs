import { readFileSync } from "node:fs"
for (const file of process.argv.slice(2)) {
  const o = JSON.parse(readFileSync(file, "utf8"))
  if (o.error) console.log(file, o.error.slice(0, 300))
  let page = 0, code = new Set()
  const lines = []
  for (const [screen, r] of Object.entries(o.screens)) {
    if (r.error) { lines.push(`  ${screen} error ${r.error.slice(0, 120)}`); continue }
    const p = r.entries.filter((e) => e.check !== "code")
    for (const e of r.entries.filter((e) => e.check === "code")) code.add(e.at)
    page += p.reduce((n, e) => n + (e.count ?? 1), 0)
    const kinds = {}
    for (const e of p) kinds[e.kind] = (kinds[e.kind] ?? 0) + (e.count ?? 1)
    lines.push(`  ${screen.padEnd(26)} ${String(r.ms).padStart(5)} ms  ${JSON.stringify(kinds)}`)
  }
  console.log(`${file.split("/").pop()}: page ${page}, code ${code.size}, start ${o.startMs} ms`)
  console.log(lines.join("\n"))
}
