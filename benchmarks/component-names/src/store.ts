import { useSyncExternalStore } from "react"

export interface LineItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
}

export interface Attachment {
  id: string
  name: string
  size: string
}

export interface Note {
  id: string
  author: string
  text: string
  at: string
}

export interface ActivityEvent {
  id: string
  text: string
  at: string
}

export interface Address {
  street: string
  city: string
  postcode: string
  country: string
}

export interface InvoiceState {
  invoice: { number: string; customer: string; deleted: boolean }
  attachments: Attachment[]
  lineItems: LineItem[]
  billing: Address
  shipping: Address
  events: ActivityEvent[]
  notes: Note[]
}

let state: InvoiceState = {
  invoice: { number: "INV-2041", customer: "Northwind Traders", deleted: false },
  attachments: [
    { id: "att-1", name: "signed-quote.pdf", size: "240 KB" },
    { id: "att-2", name: "purchase-order-118.pdf", size: "88 KB" },
  ],
  lineItems: [
    { id: "line-1", description: "Design workshop", quantity: 1, unitPrice: 1200 },
    { id: "line-2", description: "Prototype build", quantity: 3, unitPrice: 950 },
    { id: "line-3", description: "Usability testing", quantity: 2, unitPrice: 600 },
  ],
  billing: { street: "12 Rue La Fayette", city: "Paris", postcode: "75009", country: "France" },
  shipping: { street: "88 Avenue Jean Jaurès", city: "Paris", postcode: "75019", country: "France" },
  events: [
    { id: "event-1", text: "Maya created the invoice", at: "Nov 28" },
    { id: "event-2", text: "Sent to billing@northwind.example", at: "Nov 29" },
  ],
  notes: [{ id: "note-1", author: "Sam", text: "Customer asked to split the payment over two months.", at: "Dec 2" }],
}

const listeners = new Set<() => void>()

function set(next: Partial<InvoiceState>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getState() {
  return state
}

export function useInvoiceState() {
  return useSyncExternalStore(subscribe, getState)
}

export function deleteInvoice() {
  set({ invoice: { ...state.invoice, deleted: true } })
}

export function removeAttachment(id: string) {
  set({ attachments: state.attachments.filter((attachment) => attachment.id !== id) })
}

export function updateLineItem(id: string, change: Partial<LineItem>) {
  set({ lineItems: state.lineItems.map((item) => (item.id === id ? { ...item, ...change } : item)) })
}

export function removeLineItem(id: string) {
  set({ lineItems: state.lineItems.filter((item) => item.id !== id) })
}

export function addLineItem() {
  const id = `line-${state.lineItems.length + 1}-${Date.now()}`
  set({ lineItems: [...state.lineItems, { id, description: "", quantity: 1, unitPrice: 0 }] })
}

export function updateAddress(which: "billing" | "shipping", change: Partial<Address>) {
  set({ [which]: { ...state[which], ...change } })
}

export function deleteNote(id: string) {
  set({ notes: state.notes.filter((note) => note.id !== id) })
}

export function addNote(text: string) {
  set({ notes: [...state.notes, { id: `note-${Date.now()}`, author: "Maya", text, at: "Today" }] })
}
