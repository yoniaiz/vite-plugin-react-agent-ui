import { jsonSchema, tool, type ToolSet } from "ai"

type ListedTool = { name: string; description: string; input_schema: Record<string, unknown> }

const BODY_KEY = "agentUITools"
const NAME = /^[A-Za-z0-9_.-]{1,128}$/

function isListedTool(value: unknown): value is ListedTool {
  if (!value || typeof value !== "object") return false
  const entry = value as Record<string, unknown>
  return (
    typeof entry.name === "string" &&
    NAME.test(entry.name) &&
    typeof entry.description === "string" &&
    !!entry.input_schema &&
    typeof entry.input_schema === "object"
  )
}

function agentUIToolsFrom(body: unknown): ToolSet {
  const listed = body && typeof body === "object" ? (body as Record<string, unknown>)[BODY_KEY] : undefined
  if (!Array.isArray(listed)) return {}
  return Object.fromEntries(
    listed
      .filter(isListedTool)
      .map((entry) => [
        entry.name,
        tool({ description: entry.description, inputSchema: jsonSchema(entry.input_schema as Parameters<typeof jsonSchema>[0]) }),
      ])
  )
}

export { agentUIToolsFrom }
