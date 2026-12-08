import { createLazyRoute } from "@tanstack/react-router"

function Reports() {
  return (
    <>
      <h1>Reports</h1>
      <label>
        Date range
        <select>
          <option>This week</option>
          <option>This month</option>
        </select>
      </label>
    </>
  )
}

export const Route = createLazyRoute("/reports")({ component: Reports })
