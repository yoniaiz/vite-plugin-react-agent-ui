export type InvoiceStatus = "paid" | "open" | "overdue";

export type StoredInvoiceStatus = Exclude<InvoiceStatus, "overdue">;

export interface Invoice {
  id: string;
  number: string;
  customerId: string;
  amount: number;
  issuedOn: string;
  dueOn: string;
  status: StoredInvoiceStatus;
  note: string;
}

export interface InvoiceView extends Omit<Invoice, "status"> {
  status: InvoiceStatus;
  customerName: string;
}

export interface InvoiceUpdate {
  amount?: number;
  dueOn?: string;
  status?: StoredInvoiceStatus;
  note?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  company: string;
  country: string;
  createdOn: string;
}

export interface NewCustomer {
  name: string;
  email: string;
  company: string;
  country: string;
}

export type TransactionKind = "payment" | "refund" | "fee" | "payout";

export interface Transaction {
  id: string;
  date: string;
  description: string;
  kind: TransactionKind;
  account: string;
  amount: number;
}

export type TeamRole = "owner" | "admin" | "member";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  lastActive: string;
}

export interface Profile {
  name: string;
  email: string;
  password: string;
  cardNumber: string;
}

export type NotificationChannel = "email" | "slack";

export type NotificationTopic = "weeklyDigest" | "deployFailures" | "invoicePaid" | "newCustomer";

export type NotificationSettings = Record<NotificationChannel, Record<NotificationTopic, boolean>>;

export interface ChatMessage {
  id: string;
  author: "user" | "support";
  text: string;
  sentAt: string;
}
