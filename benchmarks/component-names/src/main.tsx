import "./styles.css"

import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter } from "react-router"
import { RouterProvider } from "react-router/dom"
import { InvoiceEditorScreen } from "./screens/InvoiceEditor"

const router = createBrowserRouter([{ path: "/", Component: InvoiceEditorScreen }])

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
