import { create } from "zustand"

type Profile = { name: string; email: string; country: string; newsletter: boolean }

type Shipment = {
  fullName: string
  phone: string
  street: string
  city: string
  deliveryDate: string
  options: string[]
  billingDifferent: boolean
  billingName: string
  billingStreet: string
  billingCity: string
}

type Settings = {
  language: string
  emailDigest: boolean
  pushAlerts: boolean
  shareUsage: boolean
  cacheSize: string
  debugLogging: boolean
  logLevel: string
  keepLogsDays: string
}

type OrderStatus = "Paid" | "Shipped" | "Refunded" | "Cancelled"

type Order = { id: number; customer: string; city: string; date: string; total: number; status: OrderStatus }

type Payment = { cardHolder: string; cardLast4: string; expiry: string; passwordChanged: boolean }

type Project = { id: number; name: string; owner: string; archived: boolean }

type Column = "To do" | "Doing" | "Done"

type Board = Record<Column, string[]>

type Display = { volume: number; price: [number, number]; theme: string }

type Embeds = { stars: number; review: string | null; prefs: { newsletter: boolean; updates: boolean; unsubscribed: boolean } | null; paid: boolean }

type State = {
  version: number
  profile: Profile
  shipments: Shipment[]
  settings: Settings
  orders: Order[]
  payment: Payment
  projects: Project[]
  board: Board
  priorities: string[]
  display: Display
  embeds: Embeds
}

type Actions = {
  saveProfile: (profile: Profile) => void
  placeShipment: (shipment: Shipment) => void
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  setOrderStatus: (ids: number[], status: OrderStatus) => void
  duplicateOrder: (id: number) => void
  deleteOrder: (id: number) => void
  savePayment: (payment: Payment) => void
  setArchived: (id: number, archived: boolean) => void
  setBoard: (board: Board) => void
  setPriorities: (priorities: string[]) => void
  setDisplay: (display: Partial<Display>) => void
  setEmbeds: (embeds: Partial<Embeds>) => void
  reset: () => void
}

const CUSTOMERS = [
  "Ada Lovelace",
  "Grace Hopper",
  "Alan Turing",
  "Katherine Johnson",
  "Linus Torvalds",
  "Margaret Hamilton",
  "Tim Berners-Lee",
  "Radia Perlman",
  "Edsger Dijkstra",
  "Barbara Liskov",
  "Donald Knuth",
  "Frances Allen",
]
const CITIES = ["Berlin", "Paris", "London", "Madrid", "Rome", "Amsterdam", "Vienna", "Lisbon"]
const STATUSES: OrderStatus[] = ["Paid", "Paid", "Shipped", "Paid", "Shipped", "Refunded", "Paid", "Cancelled"]
const ORDER_COUNT = 60
const FIRST_ORDER_ID = 1001
const FIRST_ORDER_DAY = Date.UTC(2026, 9, 1)
const DAY_MS = 86_400_000

function seedOrders(): Order[] {
  return Array.from({ length: ORDER_COUNT }, (_, index) => ({
    id: FIRST_ORDER_ID + index,
    customer: CUSTOMERS[(index * 7) % CUSTOMERS.length],
    city: CITIES[(index * 5 + 3) % CITIES.length],
    date: new Date(FIRST_ORDER_DAY + index * DAY_MS + (index % 3) * 3_600_000).toISOString().slice(0, 10),
    total: Math.round((19 + ((index * 37) % 240) + (index % 4) * 0.5) * 100) / 100,
    status: STATUSES[(index * 3) % STATUSES.length],
  }))
}

function seed(): Omit<State, "version"> {
  return {
    profile: { name: "Sam Rivera", email: "sam@example.com", country: "Spain", newsletter: true },
    shipments: [],
    settings: {
      language: "English",
      emailDigest: true,
      pushAlerts: false,
      shareUsage: true,
      cacheSize: "256 MB",
      debugLogging: false,
      logLevel: "Warnings",
      keepLogsDays: "30",
    },
    orders: seedOrders(),
    payment: { cardHolder: "", cardLast4: "", expiry: "", passwordChanged: false },
    projects: [
      { id: 1, name: "Website redesign", owner: "Grace Hopper", archived: false },
      { id: 2, name: "Mobile app beta", owner: "Alan Turing", archived: false },
      { id: 3, name: "Q4 marketing push", owner: "Radia Perlman", archived: false },
      { id: 4, name: "Data warehouse migration", owner: "Barbara Liskov", archived: false },
      { id: 5, name: "Office move", owner: "Donald Knuth", archived: false },
      { id: 6, name: "Holiday party", owner: "Frances Allen", archived: true },
    ],
    board: { "To do": ["Write docs", "Design logo", "Plan launch"], Doing: ["Set up CI"], Done: ["Pick a name"] },
    priorities: ["Update pricing page", "Answer support tickets", "Plan the offsite", "Fix login bug", "Review hiring pipeline"],
    display: { volume: 30, price: [10, 90], theme: "Light" },
    embeds: { stars: 0, review: null, prefs: null, paid: false },
  }
}

const useStore = create<State & Actions>()((set) => ({
  version: 0,
  ...seed(),
  saveProfile: (profile) => set({ profile }),
  placeShipment: (shipment) => set((state) => ({ shipments: [shipment, ...state.shipments] })),
  setSetting: (key, value) => set((state) => ({ settings: { ...state.settings, [key]: value } })),
  setOrderStatus: (ids, status) =>
    set((state) => ({ orders: state.orders.map((order) => (ids.includes(order.id) ? { ...order, status } : order)) })),
  duplicateOrder: (id) =>
    set((state) => {
      const source = state.orders.find((order) => order.id === id)
      if (!source) return {}
      const next = Math.max(...state.orders.map((order) => order.id)) + 1
      return { orders: [...state.orders, { ...source, id: next, date: new Date().toISOString().slice(0, 10), status: "Paid" }] }
    }),
  deleteOrder: (id) => set((state) => ({ orders: state.orders.filter((order) => order.id !== id) })),
  savePayment: (payment) => set({ payment }),
  setArchived: (id, archived) =>
    set((state) => ({ projects: state.projects.map((project) => (project.id === id ? { ...project, archived } : project)) })),
  setBoard: (board) => set({ board }),
  setPriorities: (priorities) => set({ priorities }),
  setDisplay: (display) => set((state) => ({ display: { ...state.display, ...display } })),
  setEmbeds: (embeds) => set((state) => ({ embeds: { ...state.embeds, ...embeds } })),
  reset: () => set((state) => ({ ...seed(), version: state.version + 1 })),
}))

export { useStore }
export type { Board, Column, Display, Embeds, Order, OrderStatus, Payment, Profile, Project, Settings, Shipment }
