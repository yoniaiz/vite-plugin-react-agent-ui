import { createBrowserRouter } from "react-router"
import { Home, Layout } from "./Layout.tsx"
import { SCREENS } from "./screens.ts"

const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [{ index: true, element: <Home /> }, ...SCREENS.map(({ path, Component }) => ({ path: path.slice(1), element: <Component /> }))],
  },
])

export { router }
