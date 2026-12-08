import type { PropInfo, Vocabulary, VocabularyComponent } from "@agent-ui/code-reader"

type DesignData = Omit<Vocabulary, "components"> & {
  props: PropInfo[]
  components: (Omit<VocabularyComponent, "props"> & { props: number[] })[]
}

type DesignSource = DesignData | (() => Promise<DesignData>)

const DESIGN_POINTER = "see_design: the app's building blocks, to write new UI with."

let source: DesignSource | null = null
let loading: Promise<Vocabulary> | null = null

function setDesignSource(next: DesignSource | null) {
  source = next
  loading = null
}

function hasDesign() {
  return source !== null
}

function loadDesign(): Promise<Vocabulary | null> {
  const current = source
  if (!current) return Promise.resolve(null)
  loading ??= Promise.all([typeof current === "function" ? current() : current, import("./design")])
    .then(([data, { expandDesign }]) => expandDesign(data))
    .catch((error) => {
      loading = null
      throw error
    })
  return loading
}

export { DESIGN_POINTER, hasDesign, loadDesign, setDesignSource, type DesignData, type DesignSource }
