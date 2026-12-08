type Tool = {
  name: string
  title?: string
  description: string
  inputSchema?: object
  annotations?: Record<string, boolean>
  execute: (input: object, options: { signal: AbortSignal }) => Promise<unknown>
}

function installModelContext() {
  const NAME = /^[A-Za-z0-9_.-]{1,128}$/
  const tools = new Map<string, Tool>()
  class ModelContext extends EventTarget {
    registerTool(tool: Tool, options: { signal?: AbortSignal } = {}) {
      const invalid = (message: string) => Promise.reject(new DOMException(message, "InvalidStateError"))
      if (typeof tool?.execute !== "function") return Promise.reject(new TypeError("execute is required"))
      if (typeof tool.name !== "string" || !NAME.test(tool.name)) return invalid(`bad name ${tool.name}`)
      if (!tool.description) return invalid("empty description")
      if (tools.has(tool.name)) return invalid(`duplicate ${tool.name}`)
      const { signal } = options
      if (signal?.aborted) return Promise.reject(signal.reason)
      const id = tool.name
      tools.set(id, {
        ...tool,
        annotations: {
          readOnlyHint: false,
          untrustedContentHint: false,
          consequentialHint: false,
          debugging: false,
          ...tool.annotations,
        },
      })
      this.dispatchEvent(new Event("toolchange"))
      return new Promise<undefined>((resolve, reject) => {
        signal?.addEventListener("abort", () => {
          tools.delete(id)
          this.dispatchEvent(new Event("toolchange"))
          reject(signal.reason)
        })
        setTimeout(() => resolve(undefined))
      })
    }
    waitForToolsUntil() {}
    async getTools() {
      return [...tools.values()].map(({ execute: _execute, ...info }) => info)
    }
    async executeTool(tool: { name: string }, input: unknown = {}, options: { signal?: AbortSignal } = {}) {
      const found = tools.get(tool.name)
      if (!found) throw new DOMException("no such tool", "NotFoundError")
      if (typeof input !== "object" || input === null) throw new DOMException("invalid input", "DataError")
      const signal = options.signal ?? new AbortController().signal
      let result: unknown
      try {
        result = await found.execute(input, { signal })
      } catch {
        throw new DOMException("tool rejected", "OperationError")
      }
      try {
        return JSON.stringify(result)
      } catch {
        throw new DOMException("unserializable result", "OperationError")
      }
    }
  }
  const context = new ModelContext()
  Object.defineProperty(Document.prototype, "modelContext", { configurable: true, get: () => context })
}

export { installModelContext }
