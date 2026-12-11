import "@mantine/core/styles.css"
import "@mantine/notifications/styles.css"
import "./styles.css"

import { AssistantRuntimeProvider, AuiConfig, Tools } from "@assistant-ui/react"
import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/react-ai-sdk"
import { createTheme, MantineProvider, Notification } from "@mantine/core"
import { Notifications } from "@mantine/notifications"
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router/dom"
import { agentUIToolkit } from "vite-plugin-react-agent-ui/assistant-ui"
import { ToolBlock } from "./chat/ToolBlock.tsx"
import { router } from "./router.tsx"

const theme = createTheme({
  components: { Notification: Notification.extend({ defaultProps: { closeButtonProps: { "aria-label": "Close notification" } } }) },
})
const toolkit = agentUIToolkit({ render: ToolBlock })
const transport = new AssistantChatTransport({ api: "/api/chat", body: () => ({ page: location.pathname }) })

function App() {
  const runtime = useChatRuntime({ transport, sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls })
  return (
    <AssistantRuntimeProvider runtime={runtime} config={AuiConfig({ tools: Tools({ toolkit }) })}>
      <RouterProvider router={router} />
    </AssistantRuntimeProvider>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light">
      <Notifications position="bottom-left" />
      <App />
    </MantineProvider>
  </StrictMode>
)
