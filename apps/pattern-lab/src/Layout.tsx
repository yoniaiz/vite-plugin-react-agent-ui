import { useSyncExternalStore } from "react"
import { NavLink, Outlet, useLocation } from "react-router"
import { checkCase, subscribe } from "./lab.ts"
import { SCREENS } from "./screens.ts"

function TaskBox() {
  const location = useLocation()
  const screen = SCREENS.find((item) => item.path === location.pathname)
  useSyncExternalStore(subscribe, () => JSON.stringify(screen ? screen.cases.map((item) => checkCase(screen.id, item)) : []))
  if (!screen) return null
  return (
    <aside className="task-box" data-agent-hidden="">
      <strong>
        Pattern {screen.pattern}: {screen.patternName} · {screen.library}
      </strong>
      <ul>
        {screen.cases.map((item) => {
          const outcome = checkCase(screen.id, item)
          return (
            <li key={item.id}>
              <span className={outcome === true ? "pass" : "fail"}>{outcome === true ? "✓" : "·"}</span> {item.task}
              {item.expect === "refuse" ? <em> (expected: the agent can't, and says so)</em> : null}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

function Layout() {
  return (
    <div className="lab">
      <nav className="lab-nav" data-agent-hidden="" aria-label="Lab screens">
        <NavLink to="/" end>
          Pattern lab
        </NavLink>
        {SCREENS.map((screen) => (
          <NavLink key={screen.id} to={screen.path}>
            {screen.pattern}. {screen.title} <small>{screen.library}</small>
          </NavLink>
        ))}
      </nav>
      <main className="lab-main">
        <TaskBox />
        <Outlet />
      </main>
    </div>
  )
}

function Home() {
  return (
    <section className="screen">
      <h1>Pattern lab</h1>
      <p className="summary">One screen per advanced UI pattern, each on the library its docs show. Pick a screen on the left.</p>
    </section>
  )
}

export { Home, Layout }
