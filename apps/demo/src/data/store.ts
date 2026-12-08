import { create } from "zustand";
import {
  seedChat,
  seedCustomers,
  seedInvoices,
  seedNotificationSettings,
  seedProfile,
  seedTeam,
  seedTransactions,
} from "./seed";
import { TODAY } from "./today";
import type {
  ChatMessage,
  Customer,
  Invoice,
  InvoiceUpdate,
  NewCustomer,
  NotificationChannel,
  NotificationSettings,
  NotificationTopic,
  Profile,
  TeamMember,
  TeamRole,
  Transaction,
} from "./types";

export const WRITE_DELAY_MS = 400;
const REPLY_DELAY_MS = 900;

interface AppState {
  customers: Customer[];
  invoices: Invoice[];
  transactions: Transaction[];
  team: TeamMember[];
  profile: Profile;
  notifications: NotificationSettings;
  chat: ChatMessage[];
  selectedInvoiceId: string | null;
  supportTyping: boolean;
}

const customers = seedCustomers();

export const useAppStore = create<AppState>(() => ({
  customers,
  invoices: seedInvoices(customers),
  transactions: seedTransactions(),
  team: seedTeam(),
  profile: seedProfile(),
  notifications: seedNotificationSettings(),
  chat: seedChat(),
  selectedInvoiceId: null,
  supportTyping: false,
}));

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function selectInvoice(id: string | null) {
  useAppStore.setState({ selectedInvoiceId: id });
}

export async function updateInvoice(id: string, update: InvoiceUpdate) {
  await wait(WRITE_DELAY_MS);

  const current = useAppStore.getState().invoices.find((invoice) => invoice.id === id);
  if (!current) {
    throw new Error(`Invoice ${id} not found`);
  }

  const next: Invoice = { ...current, ...update };
  useAppStore.setState((state) => ({
    invoices: state.invoices.map((invoice) => (invoice.id === id ? next : invoice)),
  }));

  return next;
}

export function markInvoicePaid(id: string) {
  return updateInvoice(id, { status: "paid" });
}

export async function deleteInvoice(id: string) {
  await wait(WRITE_DELAY_MS);

  useAppStore.setState((state) => ({
    invoices: state.invoices.filter((invoice) => invoice.id !== id),
    selectedInvoiceId: state.selectedInvoiceId === id ? null : state.selectedInvoiceId,
  }));
}

export async function createCustomer(input: NewCustomer) {
  await wait(WRITE_DELAY_MS);

  const { customers } = useAppStore.getState();
  if (customers.some((customer) => customer.email.toLowerCase() === input.email.toLowerCase())) {
    throw new Error("A customer with this email already exists");
  }

  const customer: Customer = {
    ...input,
    id: `cus_${String(customers.length + 1).padStart(3, "0")}`,
    createdOn: TODAY,
  };
  useAppStore.setState((state) => ({ customers: [...state.customers, customer] }));

  return customer;
}

export async function updateProfile(profile: Profile) {
  await wait(WRITE_DELAY_MS);
  useAppStore.setState({ profile });
}

export async function setNotification(channel: NotificationChannel, topic: NotificationTopic, enabled: boolean) {
  useAppStore.setState((state) => ({
    notifications: {
      ...state.notifications,
      [channel]: { ...state.notifications[channel], [topic]: enabled },
    },
  }));
  await wait(WRITE_DELAY_MS);
}

export async function changeMemberRole(id: string, role: TeamRole) {
  await wait(WRITE_DELAY_MS);
  useAppStore.setState((state) => ({
    team: state.team.map((member) => (member.id === id ? { ...member, role } : member)),
  }));
}

export async function removeMember(id: string) {
  await wait(WRITE_DELAY_MS);
  useAppStore.setState((state) => ({ team: state.team.filter((member) => member.id !== id) }));
}

function replyTo(text: string) {
  const lower = text.toLowerCase();

  if (lower.includes("overdue")) {
    return "You can see every overdue invoice from the Invoices screen by choosing the Overdue filter. Reminders go out three days after the due date.";
  }
  if (lower.includes("refund")) {
    return "Refunds show up in Transactions within one business day. Partial refunds are listed with their own row.";
  }
  if (lower.includes("slack") || lower.includes("notification")) {
    return "Notification preferences live under Settings → Notifications, with separate switches for email and Slack.";
  }
  if (lower.includes("invoice")) {
    return "Open the invoice from the Invoices screen to change its amount, due date or status. Changes save right away.";
  }

  return "Thanks, I've noted that. Is there anything specific about invoices, payments or your team I can look into?";
}

let messageCount = 1;
let minuteOffset = 0;

function nextMessage(author: ChatMessage["author"], text: string): ChatMessage {
  messageCount += 1;
  minuteOffset += 1;
  const minutes = String(3 + minuteOffset).padStart(2, "0");

  return { id: `msg_${messageCount}`, author, text, sentAt: `${TODAY}T09:${minutes}:00Z` };
}

export async function sendChatMessage(text: string) {
  useAppStore.setState((state) => ({ chat: [...state.chat, nextMessage("user", text)], supportTyping: true }));

  await wait(REPLY_DELAY_MS);

  useAppStore.setState((state) => ({
    chat: [...state.chat, nextMessage("support", replyTo(text))],
    supportTyping: false,
  }));
}
