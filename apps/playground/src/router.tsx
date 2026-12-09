import { createBrowserRouter } from "react-router"
import { Layout } from "./Layout.tsx"
import { Board } from "./pages/Board.tsx"
import { Checkout } from "./pages/Checkout.tsx"
import { Display } from "./pages/Display.tsx"
import { Embeds } from "./pages/Embeds.tsx"
import { Orders } from "./pages/Orders.tsx"
import { Payment } from "./pages/Payment.tsx"
import { Profile } from "./pages/Profile.tsx"
import { Projects } from "./pages/Projects.tsx"
import { Settings } from "./pages/Settings.tsx"
import { Start } from "./pages/Start.tsx"

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Start /> },
      { path: "profile", element: <Profile /> },
      { path: "checkout", element: <Checkout /> },
      { path: "settings", element: <Settings /> },
      { path: "orders", element: <Orders /> },
      { path: "payment", element: <Payment /> },
      { path: "projects", element: <Projects /> },
      { path: "board", element: <Board /> },
      { path: "display", element: <Display /> },
      { path: "embeds", element: <Embeds /> },
    ],
  },
])

export { router }
