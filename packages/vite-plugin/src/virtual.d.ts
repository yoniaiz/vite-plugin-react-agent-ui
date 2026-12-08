declare module "virtual:agent-ui/options" {
  const options: {
    timeout?: number
    webmcp: boolean
    appMap: boolean
  }
  export default options
}

declare module "virtual:agent-ui/app-map" {
  const map: import("@agent-ui/types").AppMapData
  export default map
}

declare module "virtual:agent-ui/core" {
  export const createBridge: typeof import("./core").createBridge
}

declare module "virtual:agent-ui/readiness" {
  const readiness: import("./readiness-types").Readiness | null
  export default readiness
}

declare module "virtual:agent-ui-live" {
  export const live: import("@agent-ui/types").LiveSource
}
