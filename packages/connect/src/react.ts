import { useSyncExternalStore } from "react"
import type { Approvals, PendingApproval } from "./index.ts"

const NONE: readonly PendingApproval[] = []

function usePendingApprovals(approvals: Approvals, call?: string): readonly PendingApproval[] {
  const all = useSyncExternalStore(approvals.subscribe, approvals.list, () => NONE)
  return call === undefined ? all : all.filter((item) => item.call === call)
}

export { usePendingApprovals }
