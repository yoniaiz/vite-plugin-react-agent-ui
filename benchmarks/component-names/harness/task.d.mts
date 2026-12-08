export declare const tasks: Record<string, { words: string; expected: (initial: unknown) => unknown }>
export declare const system: string
export declare const toolPath: string
export declare function prompt(options: { port: number; tools: unknown[]; task: string }): string
export declare function isCorrect(task: string, saved: unknown[]): boolean
