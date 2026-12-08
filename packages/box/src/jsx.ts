import { transform } from "sucrase";
import { ELEMENT_FACTORY, FRAGMENT } from "./names.ts";

const COMPONENT_NAME = /^\s*(?:export\s+default\s+)?(?:async\s+)?(?:function\s+([A-Z][\w$]*)|(?:const|let|var)\s+([A-Z][\w$]*)\s*=)/gm;
const EXPORT_DEFAULT = /^(\s*)export\s+default\s+/gm;
const SUCRASE_POSITION = /\((\d+):(\d+)\)/;

export type JSXOutput = { code: string; name: string } | { error: { message: string; line?: number } };

export function compileComponent(source: string): JSXOutput {
  const names = [...source.matchAll(COMPONENT_NAME)].map((match) => match[1] ?? match[2]);
  const name = names.at(-1);
  if (!name) {
    return { error: { message: "No component found: declare a function whose name starts with a capital letter." } };
  }

  try {
    const { code } = transform(source.replace(EXPORT_DEFAULT, "$1"), {
      transforms: ["jsx"],
      jsxRuntime: "classic",
      jsxPragma: ELEMENT_FACTORY,
      jsxFragmentPragma: FRAGMENT,
      production: true,
    });
    return { code, name };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const position = SUCRASE_POSITION.exec(message);
    return {
      error: {
        message: `SyntaxError: ${message.replace(/^Error transforming [^:]*:\s*/, "")}`,
        line: position ? Number(position[1]) : undefined,
      },
    };
  }
}
