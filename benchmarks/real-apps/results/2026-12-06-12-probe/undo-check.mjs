import { readFileSync } from "node:fs"
const o = JSON.parse(readFileSync(process.argv[2], "utf8"))
if (o.error) console.log(o.error)
const first = JSON.parse(o.calls[0].r)
const db = JSON.parse(o.calls[1].r)
console.log(o.calls[0].ms, "ms", first.ok ? "" : first.error?.message?.slice(0, 200))
for (const [label, ids] of [["page 2, first Reject", first.value[0]], ["page 1, second Reject", first.value[1]]]) console.log(" ", label, ids.map((id) => `${id}:${db[id]}`).join(" "))
