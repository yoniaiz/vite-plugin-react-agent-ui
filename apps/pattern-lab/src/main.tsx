import "@mantine/core/styles.css"
import "@mantine/dates/styles.css"
import "./styles.css"

import { MantineProvider } from "@mantine/core"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router/dom"
import { Toaster } from "sonner"
import { checkCase, stateOf } from "./lab.ts"
import { router } from "./router.tsx"
import { SCREENS } from "./screens.ts"

declare global {
  interface Window {
    __lab: {
      screens: () => unknown[]
      state: (screen: string) => unknown
      check: (screen: string) => Record<string, true | string>
    }
  }
}

window.__lab = {
  screens: () =>
    SCREENS.map(({ Component: _, cases, ...screen }) => ({
      ...screen,
      cases: cases.map(({ check: __, ...item }) => ({ ...item, expect: item.expect ?? "change" })),
    })),
  state: (screen) => JSON.parse(JSON.stringify(stateOf(screen))),
  check: (screen) => {
    const found = SCREENS.find((item) => item.id === screen)
    if (!found) throw new Error(`No screen ${screen}`)
    return Object.fromEntries(found.cases.map((item) => [item.id, checkCase(screen, item)]))
  },
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MantineProvider defaultColorScheme="light">
      <Toaster position="bottom-right" />
      <RouterProvider router={router} />
    </MantineProvider>
  </StrictMode>
)
