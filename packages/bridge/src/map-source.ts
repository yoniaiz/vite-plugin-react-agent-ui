import type { AppMapData } from "@agent-ui/types"

type MapSource = AppMapData | (() => Promise<AppMapData>)

let source: MapSource | null = null
let loading: Promise<AppMapData> | null = null

function setMapSource(next: MapSource | null) {
  source = next
  loading = null
}

function hasMap() {
  return source !== null
}

function loadMap(): Promise<AppMapData | null> {
  const current = source
  if (!current) return Promise.resolve(null)
  if (typeof current !== "function") return Promise.resolve(current)
  loading ??= current().catch((error) => {
    loading = null
    throw error
  })
  return loading
}

export { hasMap, loadMap, setMapSource, type MapSource }
