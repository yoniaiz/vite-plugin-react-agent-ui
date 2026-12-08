import type { DesignData } from "@agent-ui/bridge"
import type { PropInfo, Vocabulary } from "@agent-ui/code-reader"

function pageDesign(vocabulary: Vocabulary): DesignData {
  const index = new Map<string, number>()
  const props: PropInfo[] = []
  const components = vocabulary.components.map((component) => ({
    ...component,
    props: component.props.map((prop) => {
      const key = JSON.stringify(prop)
      let at = index.get(key)
      if (at === undefined) {
        at = props.push(prop) - 1
        index.set(key, at)
      }
      return at
    }),
  }))
  return { ...vocabulary, props, components }
}

export { pageDesign }
