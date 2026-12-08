import { fileURLToPath } from "node:url"
import { writeRuntime } from "../src/bundle.ts"

await writeRuntime(fileURLToPath(new URL("../dist/bridge/", import.meta.url)), "production", true)
