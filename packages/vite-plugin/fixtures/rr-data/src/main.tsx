import { createRoot } from "react-dom/client"
import { createBrowserRouter, Link, Outlet, redirect, useLoaderData } from "react-router"
import { RouterProvider } from "react-router/dom"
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
  const project = useLoaderData() as { id: string }
  return (
    <>
      <h1>Project {project.id}</h1>
      <p>Loaded project {project.id}</p>
      <button>Archive project</button>
    </>
  )
}

const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: Home },
      { path: "settings", Component: SettingsLayout, children: [{ path: "notifications", Component: Notifications }] },
      {
        path: "projects/:projectId",
        loader: ({ params }) => {
          calls.project += 1
          return { id: params.projectId }
        },
        Component: Project,
      },
      { path: "reports", lazy: () => import("./reports") },
      { path: "admin", loader: () => redirect("/login"), Component: Admin },
      { path: "login", Component: Login },
    ],
  },
])

createRoot(document.getElementById("root")!).render(<RouterProvider router={router} />)
