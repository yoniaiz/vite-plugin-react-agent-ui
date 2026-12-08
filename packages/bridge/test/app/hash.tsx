import * as React from "react"
import { createRoot } from "react-dom/client"

function useHashPath() {
  const read = () => location.hash.slice(1).replace(/\?.*$/, "") || "/"
  const [path, setPath] = React.useState(read)
  React.useEffect(() => {
    const update = () => setPath(read())
    addEventListener("popstate", update)
    addEventListener("hashchange", update)
    return () => {
      removeEventListener("popstate", update)
      removeEventListener("hashchange", update)
    }
  }, [])
  return path
}

function App() {
  const path = useHashPath()
  React.useEffect(() => {
    if (path === "/old-products") history.replaceState(history.state, "", "#/products?sort=name")
    if (path === "/old-products") dispatchEvent(new PopStateEvent("popstate", { state: history.state }))
  }, [path])
  if (path === "/products") {
    return (
      <main>
        <h1>Products</h1>
        <label>
          Search products <input />
        </label>
      </main>
    )
  }
  if (path === "/old-products") return <main>Moving…</main>
  if (path === "/keys") {
    return (
      <main>
        <h1>Key 7</h1>
      </main>
    )
  }
  if (path === "/invoices") {
    return (
      <main>
        <h1>Posters Galore</h1>
      </main>
    )
  }
  return (
    <main>
      <h1>Home</h1>
      <a href="#/products">Products</a>
      <nav>
        <a href="#/products">Posters</a>
      </nav>
      <button type="button">Open settings</button>
    </main>
  )
}

export function mount(root: HTMLElement) {
  createRoot(root).render(<App />)
}
