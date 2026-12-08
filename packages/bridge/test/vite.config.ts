import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin } from "vite"
import { liveTransform } from "../../live/src/index.ts"

const live = liveTransform()
const transform = live.transform as Extract<Plugin["transform"], Function>

const liveForSizes: Plugin = {
  ...live,
  transform(code, id, options) {
    return /\/test\/app\/(sizes|unrendered)[^/]*$/.test(id) ? transform.call(this, code, id, options) : null
  },
}

export default defineConfig({
  root: "test/app",
  plugins: [liveForSizes, react()],
  resolve: { alias: { "@testing-library/dom": fileURLToPath(new URL("../src/dom-stub.ts", import.meta.url)) } },
})
