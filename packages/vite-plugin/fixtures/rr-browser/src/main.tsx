import { lazy, Suspense } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useParams } from "react-router"
import { Home, Login, Notifications } from "./screens"

const Reports = lazy(() => import("./reports"))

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
  const { projectId } = useParams()
  return (
    <>
      <h1>Project {projectId}</h1>
      <p>Loaded project {projectId}</p>
      <button>Archive project</button>
    </>
  )
}

function AdminGuard() {
  return <Navigate to="/login" replace />
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="settings" element={<SettingsLayout />}>
          <Route path="notifications" element={<Notifications />} />
        </Route>
        <Route path="projects/:projectId" element={<Project />} />
        <Route
          path="reports"
          element={
            <Suspense fallback={<p>Loading</p>}>
              <Reports />
            </Suspense>
          }
        />
        <Route path="admin" element={<AdminGuard />} />
        <Route path="login" element={<Login />} />
      </Route>
    </Routes>
  </BrowserRouter>
)
