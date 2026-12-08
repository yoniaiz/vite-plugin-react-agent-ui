import { PEOPLE } from "./people.ts"

type Order = { id: number; customer: string; amount: number; status: "Paid" | "Pending" | "Refunded"; archived: boolean }

const STATUSES: Order["status"][] = ["Paid", "Pending", "Refunded"]

function makeOrders(count = 60): Order[] {
  return Array.from({ length: count }, (_, index) => ({
    id: 1001 + index,
    customer: PEOPLE[(index * 7) % PEOPLE.length],
    amount: 40 + ((index * 37) % 460),
    status: STATUSES[index % 3],
    archived: false,
  }))
}

type Task = { id: string; title: string; status: string; priority: string; estimate: number; archived: boolean }

const VERBS = ["Fix", "Write", "Review", "Plan", "Ship", "Test", "Refactor", "Design", "Document", "Measure"]
const THINGS = ["login flow", "billing page", "search index", "export to CSV", "dark mode", "onboarding", "audit log", "rate limits", "invoice PDF", "team invites", "API keys", "webhooks"]

function makeTasks(count = 60): Task[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `TASK-${8001 + index}`,
    title: `${VERBS[index % VERBS.length]} ${THINGS[(index * 5) % THINGS.length]}`,
    status: ["Todo", "In progress", "Done", "Backlog"][index % 4],
    priority: ["Low", "Medium", "High"][index % 3],
    estimate: 1 + (index % 8),
    archived: false,
  }))
}

export { makeOrders, makeTasks }
export type { Order, Task }
