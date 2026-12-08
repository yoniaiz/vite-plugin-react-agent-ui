import { designAnswer, detailAnswer, searchAnswer } from "@agent-ui/code-reader/answers"
import type { Vocabulary } from "@agent-ui/code-reader"
import { loadDesign, type DesignData } from "./design-source"

const NO_DESIGN = "This page has no design to read: the plugin did not find components in the app's code."

function expandDesign(data: DesignData): Vocabulary {
  const { props, ...rest } = data
  return { ...rest, components: data.components.map((component) => ({ ...component, props: component.props.map((index) => props[index]!) })) }
}

async function seeDesign(input: unknown, more: string): Promise<string> {
  const vocabulary = await loadDesign()
  if (!vocabulary) return NO_DESIGN
  const query = (input ?? {}) as { text?: unknown; name?: unknown }
  if (typeof query.name === "string" && query.name.trim()) return detailAnswer(vocabulary, query.name)
  if (typeof query.text === "string" && query.text.trim()) return searchAnswer(vocabulary, query.text)
  return more ? `${designAnswer(vocabulary)}\n\n${more}` : designAnswer(vocabulary)
}

export { expandDesign, seeDesign }
