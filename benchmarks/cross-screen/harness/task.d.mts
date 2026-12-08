export declare const task: string
export declare const system: string
export declare const toolPath: string
export declare function prompt(options: { port: number; tools: unknown[] | null }): string
export declare function isCorrect(saved: unknown[]): boolean
