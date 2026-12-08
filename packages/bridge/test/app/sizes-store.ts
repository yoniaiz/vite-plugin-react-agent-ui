import { useState } from "react"

export type Transaction = {
  id: string
  date: string
  account: string
  payee: string
  category: string
  memo: string
  amount: number
  cleared: boolean
  tags: string[]
}

export type Account = { id: string; name: string; type: string; balance: number; offBudget: boolean; closed: boolean }

export type Payee = { id: string; name: string; transferAccount: string | null; favorite: boolean }

export type Category = { id: string; name: string; group: string; budgeted: number; spent: number; hidden: boolean }

export type Schedule = { id: string; payee: string; amount: number; every: string; next: string; account: string }

export type Rule = { id: string; stage: string; conditions: { field: string; op: string; value: string }[]; actions: { field: string; value: string }[] }

const ACCOUNTS = ["Bank of America", "Ally Savings", "Capital One", "Chase Sapphire", "House Asset", "Mortgage", "Vanguard 401k", "Roth IRA"]
const PAYEES = ["Kroger", "Shell", "Amazon", "Netflix", "City Water", "Comcast", "Target", "Starbucks", "Delta", "Uber", "Whole Foods", "Costco"]
const CATEGORIES = ["Food", "Gas", "Rent", "Utilities", "Fun", "Travel", "Savings", "Insurance", "Health", "Gifts", "Clothing", "Education"]

function day(index: number) {
  const date = new Date(Date.UTC(2017, 0, 1 + (index % 365)))
  return date.toISOString().slice(0, 10)
}

function transactions(count: number): Transaction[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `txn-${index}`,
    date: day(index),
    account: ACCOUNTS[index % ACCOUNTS.length],
    payee: PAYEES[index % PAYEES.length],
    category: CATEGORIES[index % CATEGORIES.length],
    memo: `Monthly statement line ${index} for the household budget, split across two cards and reconciled by hand`,
    amount: Math.round(((index * 37) % 20000) - 10000) / 100,
    cleared: index % 3 === 0,
    tags: [`#t${index % 7}`, `#q${index % 4}`],
  }))
}

export function useTransactions() {
  const [rows] = useState(() => transactions(5000))
  return rows
}

export function useAccounts() {
  const [rows] = useState<Account[]>(() =>
    Array.from({ length: 60 }, (_, index) => ({
      id: `acct-${index}`,
      name: `${ACCOUNTS[index % ACCOUNTS.length]} ${index}`,
      type: index % 2 ? "checking" : "credit",
      balance: index * 1234.5,
      offBudget: index % 5 === 0,
      closed: index % 9 === 0,
    }))
  )
  return rows
}

export function usePayees() {
  const [rows] = useState<Payee[]>(() =>
    Array.from({ length: 900 }, (_, index) => ({
      id: `payee-${index}`,
      name: `${PAYEES[index % PAYEES.length]} store ${index}`,
      transferAccount: index % 50 === 0 ? `acct-${index % 60}` : null,
      favorite: index % 11 === 0,
    }))
  )
  return rows
}

export function useCategories() {
  const [rows] = useState<Category[]>(() =>
    Array.from({ length: 140 }, (_, index) => ({
      id: `cat-${index}`,
      name: `${CATEGORIES[index % CATEGORIES.length]} ${index}`,
      group: `Group ${index % 14}`,
      budgeted: index * 10,
      spent: index * 7,
      hidden: index % 13 === 0,
    }))
  )
  return rows
}

export function useSchedules() {
  const [rows] = useState<Schedule[]>(() =>
    Array.from({ length: 300 }, (_, index) => ({
      id: `sched-${index}`,
      payee: PAYEES[index % PAYEES.length],
      amount: index * 3.5,
      every: index % 2 ? "month" : "week",
      next: day(index + 30),
      account: ACCOUNTS[index % ACCOUNTS.length],
    }))
  )
  return rows
}

export function useRules() {
  const [rows] = useState<Rule[]>(() =>
    Array.from({ length: 400 }, (_, index) => ({
      id: `rule-${index}`,
      stage: index % 3 ? "default" : "pre",
      conditions: [
        { field: "payee", op: "contains", value: PAYEES[index % PAYEES.length] },
        { field: "amount", op: "gt", value: String(index) },
      ],
      actions: [{ field: "category", value: CATEGORIES[index % CATEGORIES.length] }],
    }))
  )
  return rows
}

export function useBudgetMonths() {
  const [rows] = useState(() =>
    Array.from({ length: 36 }, (_, index) => ({
      month: `20${15 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`,
      income: index * 1000,
      budgeted: index * 900,
      categories: Object.fromEntries(CATEGORIES.map((name, at) => [name, at * index])),
    }))
  )
  return rows
}

export function usePreferences() {
  const [preferences] = useState(() => ({
    dateFormat: "MM/dd/yyyy",
    numberFormat: "comma-dot",
    firstDayOfWeek: "sunday",
    hideFraction: false,
    theme: "light",
    language: "en",
    budgetType: "envelope",
    currency: "USD",
  }))
  return preferences
}

export function useFilter() {
  return useState("")
}

export function useSelection() {
  return useState<string[]>([])
}

export function useCommands() {
  const [commands] = useState(() =>
    Object.fromEntries(Array.from({ length: 160 }, (_, index) => [`command${index}`, (id: string, options: { undo: boolean; notify: boolean }) => [id, options, index]]))
  )
  return commands
}

export function addTransaction(account: string, transaction: Partial<Transaction>) {
  return { account, transaction }
}

export function updateTransaction(id: string, changes: Partial<Transaction>) {
  return { id, changes }
}

export function deleteTransaction(id: string) {
  return id
}

export function duplicateTransaction(id: string) {
  return id
}

export function splitTransaction(id: string, parts: { amount: number; category: string }[]) {
  return { id, parts }
}

export function reconcileAccount(account: string, balance: number) {
  return { account, balance }
}

export function closeAccount(account: string, transferTo: string | null) {
  return { account, transferTo }
}

export function createAccount(name: string, type: string, balance: number, offBudget: boolean) {
  return { name, type, balance, offBudget }
}

export function renamePayee(id: string, name: string) {
  return { id, name }
}

export function mergePayees(target: string, sources: string[]) {
  return { target, sources }
}

export function setBudget(month: string, category: string, amount: number) {
  return { month, category, amount }
}

export function moveMoney(month: string, from: string, to: string, amount: number) {
  return { month, from, to, amount }
}

export function createSchedule(payee: string, amount: number, every: string, account: string) {
  return { payee, amount, every, account }
}

export function skipSchedule(id: string) {
  return id
}

export function createRule(stage: string, conditions: Rule["conditions"], actions: Rule["actions"]) {
  return { stage, conditions, actions }
}

export function applyRules(transactionIds: string[]) {
  return transactionIds
}

export function importTransactions(account: string, file: string, format: string) {
  return { account, file, format }
}

export function exportBudget(format: string) {
  return format
}

export function savePreferences(changes: Record<string, string | boolean>) {
  return changes
}

export function undoLast() {
  return true
}
