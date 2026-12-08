import { createRoot } from "react-dom/client"
import { createRootRoute, createRoute, createRouter, Link, Outlet, redirect, RouterProvider } from "@tanstack/react-router"
import { Admin, Home, Login, Notifications } from "./screens"

const calls = { project: 0 }
Object.assign(window, { __loaderCalls: calls })

function Layout() {
  return (
    <main>
      <nav>
        <Link to="/">Home</Link> <Link to="/settings/notifications">Notifications</Link>
      </nav>
      <Outlet />
    </main>
  )
}

function SettingsLayout() {
  return (
    <div>
      <p>Settings</p>
      <Outlet />
    </div>
  )
}

function Project() {
  const project = projectRoute.useLoaderData()
  return (
    <>
      <h1>Project {project.id}</h1>
      <p>Loaded project {project.id}</p>
      <button>Archive project</button>
    </>
  )
}

const rootRoute = createRootRoute({ component: Layout })
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Home })
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: "settings", component: SettingsLayout })
const notificationsRoute = createRoute({ getParentRoute: () => settingsRoute, path: "notifications", component: Notifications })
const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "projects/$projectId",
  loader: ({ params }) => {
    calls.project += 1
    return { id: params.projectId }
  },
  component: Project,
})
const reportsRoute = createRoute({ getParentRoute: () => rootRoute, path: "reports" }).lazy(() =>
  import("./reports").then((module) => module.Route)
)
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "admin",
  beforeLoad: () => {
    throw redirect({ to: "/login" })
  },
  component: Admin,
})
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: "login", component: Login })

const routeTree = rootRoute.addChildren([
  indexRoute,
  settingsRoute.addChildren([notificationsRoute]),
  projectRoute,
  reportsRoute,
  adminRoute,
  loginRoute,
])
const router = createRouter({ routeTree })

createRoot(document.getElementById("root")!).render(<RouterProvider router={router} />)
