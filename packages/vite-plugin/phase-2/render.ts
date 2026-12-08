import type { Vocabulary } from "@agent-ui/code-reader"
import { createRenderHost } from "@agent-ui/render"
import type { ViewHost, ViewPowers } from "@agent-ui/types"

type ComponentTable = { components: Record<string, unknown>; hooks: Record<string, unknown> }

function createHost(vocabulary: Vocabulary | null, table: ComponentTable, powers: ViewPowers | null): ViewHost {
  return createRenderHost({
    components: table.components,
    capabilities: table.hooks,
    ...(powers
      ? {
          viewCapabilities: (view: { id: string; title: string }) => ({ ...powers.appHooks(), ...powers.capabilities(view) }),
          network: () => powers.network() === "allow",
        }
      : {}),
    ...(vocabulary ? { vocabulary, tokens: vocabulary.tokens } : {}),
  })
}

export { createHost }
