declare module "virtual:render-test-table" {
  import type { CheckVocabulary } from "@agent-ui/markup";
  import type { TokenInput } from "../src/tokens.ts";
  export const components: Record<string, unknown>;
  export const hooks: Record<string, unknown>;
  export const vocabulary: CheckVocabulary;
  export const tokens: TokenInput[];
}
