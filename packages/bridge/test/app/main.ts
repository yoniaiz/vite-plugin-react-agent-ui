import "../../../../benchmarks/agent/src/styles.css"
import { createBridge } from "../../src/index"

import type { LiveSource } from "@agent-ui/types"

type Screen = { mount: (root: HTMLElement) => void; live?: LiveSource }

const screens = {
  ...import.meta.glob<Screen>("../../../../benchmarks/agent/src/screens/react-{base,ark}-ui.tsx"),
  ...import.meta.glob<Screen>("./*.tsx"),
}

const params = new URLSearchParams(location.search)
const name = params.get("screen") ?? "fixture"
const load = Object.entries(screens).find(([file]) => file.endsWith(`/${name}.tsx`))?.[1]
const screen = load ? await load() : null
const bridge = createBridge({
  webmcp: true,
  ...(params.has("timeout") ? { timeout: Number(params.get("timeout")) } : {}),
  ...(screen?.live ? { live: screen.live } : {}),
})
Object.assign(window, { __agent: bridge, __agentTools: bridge.tools })

if (screen) {
  screen.mount(document.getElementById("root")!)
  document.body.dataset.mounted = ""
}
