import { useAppStore } from "/src/data/store.ts"

const snapshot = () => {
  const { notifications, invoices, team, profile, customers } = useAppStore.getState()
  return JSON.parse(JSON.stringify({ notifications, invoices, team, profile, customers }))
}

const initial = snapshot()
Object.defineProperty(window, "__saved", { get: () => [{ initial, final: snapshot() }] })

const mounted = () => {
  if (!document.querySelector("h1")) return false
  if (new URLSearchParams(location.search).has("agent")) {
    if (!window.agentUI) return false
    window.__agent = window.agentUI
    window.__agentTools = window.agentUI.tools
  }
  document.body.dataset.mounted = ""
  return true
}

if (!mounted()) {
  const observer = new MutationObserver(() => mounted() && observer.disconnect())
  observer.observe(document, { subtree: true, childList: true })
}
