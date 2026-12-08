import type { AppMapData } from "@agent-ui/types"
import { createBridge } from "virtual:agent-ui/core"
import options from "virtual:agent-ui/options"
import { live } from "virtual:agent-ui-live"
import "virtual:agent-ui/readiness"
import type {} from "./client"

const { appMap, ...bridgeOptions } = options

const bridge = (window.agentUI ??= createBridge({
  ...bridgeOptions,
  live,
  appMap: appMap ? () => import("virtual:agent-ui/app-map").then((module) => module.default) : null,
}))

import.meta.hot?.on("agent-ui:app-map", (map: AppMapData) => bridge.setAppMap(map.screens.length > 0 ? map : null))
