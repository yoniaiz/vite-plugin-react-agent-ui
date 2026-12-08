import { createRoot } from "react-dom/client"
import {
  addTransaction,
  applyRules,
  closeAccount,
  createAccount,
  createRule,
  createSchedule,
  deleteTransaction,
  duplicateTransaction,
  exportBudget,
  importTransactions,
  mergePayees,
  moveMoney,
  reconcileAccount,
  renamePayee,
  savePreferences,
  setBudget,
  skipSchedule,
  splitTransaction,
  undoLast,
  updateTransaction,
  useAccounts,
  useBudgetMonths,
  useCategories,
  useCommands,
  useFilter,
  usePayees,
  usePreferences,
  useRules,
  useSchedules,
  useSelection,
  useTransactions,
  type Transaction,
} from "./sizes-store"

export { live } from "virtual:agent-ui-live"

const ROWS_SHOWN = 250
const FIELDS = 40
const NOTES = 12

function Row({ transaction, onSave, onDelete, onSelect }: { transaction: Transaction; onSave: (id: string, changes: Partial<Transaction>) => void; onDelete: (id: string) => void; onSelect: (id: string, on: boolean) => void }) {
  return (
    <tr>
      <td>
        <input type="checkbox" aria-label="Select" onChange={(event) => onSelect(transaction.id, event.target.checked)} />
      </td>
      <td>{transaction.date}</td>
      <td>{transaction.payee}</td>
      <td>{transaction.memo}</td>
      <td>{transaction.amount}</td>
      <td>
        <button type="button" onClick={() => onSave(transaction.id, { cleared: true })}>
          Clear
        </button>
        <button type="button" onClick={() => onDelete(transaction.id)}>
          Delete
        </button>
      </td>
    </tr>
  )
}

function Register({ transactions }: { transactions: Transaction[] }) {
  const [, setSelection] = useSelection()
  return (
    <section data-agent-note="The register lists every transaction of the account. Dates are typed as MM/DD/YYYY, amounts with a dot for cents.">
      <h2>Register</h2>
      <table>
        <thead>
          <tr>
            <th>Select</th>
            <th>Date</th>
            <th>Payee</th>
            <th>Memo</th>
            <th>Amount</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {transactions.slice(0, ROWS_SHOWN).map((transaction) => (
            <Row
              key={transaction.id}
              transaction={transaction}
              onSave={(id, changes) => updateTransaction(id, changes)}
              onDelete={(id) => deleteTransaction(id)}
              onSelect={(id, on) => setSelection((all) => (on ? [...all, id] : all.filter((item) => item !== id)))}
            />
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Settings() {
  const preferences = usePreferences()
  return (
    <form data-agent-note="Settings save only when Save settings is pressed; leaving the screen drops unsaved changes." onSubmit={(event) => (event.preventDefault(), savePreferences(preferences))}>
      {Array.from({ length: FIELDS }, (_, index) => (
        <label key={index} style={{ display: "block" }}>
          {`Setting number ${index + 1}`} <input defaultValue={`value ${index}`} />
        </label>
      ))}
      <button type="submit">Save settings</button>
    </form>
  )
}

function Toolbar() {
  const accounts = useAccounts()
  const payees = usePayees()
  const categories = useCategories()
  const schedules = useSchedules()
  const rules = useRules()
  const months = useBudgetMonths()
  const commands = useCommands()
  const actions: [string, () => unknown][] = [
    ["Add New", () => addTransaction(accounts[0].id, {})],
    ["Duplicate", () => duplicateTransaction("txn-0")],
    ["Split", () => splitTransaction("txn-0", [])],
    ["Reconcile", () => reconcileAccount(accounts[0].id, 0)],
    ["Close account", () => closeAccount(accounts[0].id, null)],
    ["Add account", () => createAccount("New", "checking", 0, false)],
    ["Rename payee", () => renamePayee(payees[0].id, "Renamed")],
    ["Merge payees", () => mergePayees(payees[0].id, [payees[1].id])],
    ["Budget", () => setBudget(months[0].month, categories[0].id, 0)],
    ["Move money", () => moveMoney(months[0].month, categories[0].id, categories[1].id, 0)],
    ["Schedule", () => createSchedule(payees[0].name, 0, "month", accounts[0].id)],
    ["Skip", () => skipSchedule(schedules[0].id)],
    ["New rule", () => createRule("default", [], [])],
    ["Apply rules", () => applyRules(rules.map((rule) => rule.id))],
    ["Import", () => importTransactions(accounts[0].id, "file.qif", "qif")],
    ["Export", () => exportBudget("zip")],
    ["Undo", () => undoLast()],
    ["Run command", () => commands.command0("txn-0", { undo: true, notify: false })],
  ]
  return (
    <nav data-agent-note="The toolbar acts on the selected account; Undo reverts only the last change.">
      {actions.map(([label, act]) => (
        <button key={label} type="button" onClick={act}>
          {label}
        </button>
      ))}
    </nav>
  )
}

function SizesApp() {
  const transactions = useTransactions()
  const [filter, setFilter] = useFilter()
  const shown = filter ? transactions.filter((row) => row.payee.includes(filter)) : transactions
  return (
    <main>
      <Toolbar />
      <label>
        Search <input value={filter} onChange={(event) => setFilter(event.target.value)} />
      </label>
      {Array.from({ length: NOTES }, (_, index) => (
        <aside key={index} data-agent-note={`Section ${index + 1}: totals here count cleared transactions only, and a red amount means the category is overspent this month.`}>
          <p>{`Summary ${index + 1}`}</p>
        </aside>
      ))}
      <Settings />
      <Register transactions={shown} />
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<SizesApp />)
}

export { mount }
