import { createRoot } from "react-dom/client"
import { BrowserRouter, Link, Route, Routes } from "react-router"
import { Orders } from "./orders"
import { Reviews } from "./reviews"

function Layout() {
  return (
    <nav>
      <Link to="/">Orders</Link>
      <Link to="/reviews">Reviews</Link>
    </nav>
  )
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Layout />
    <Routes>
      <Route path="/" element={<Orders />} />
      <Route path="/reviews" element={<Reviews />} />
    </Routes>
  </BrowserRouter>
)
