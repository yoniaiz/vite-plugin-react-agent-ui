import { useMemo } from "react";
import { useNavigate } from "react-router";
import { selectInvoice, useAppStore } from "./store";
import { TODAY } from "./today";
import type { Invoice, InvoiceStatus, InvoiceView } from "./types";

const MS_PER_DAY = 86_400_000;

export function invoiceStatus(invoice: Invoice): InvoiceStatus {
  if (invoice.status === "paid") {
    return "paid";
  }
  return invoice.dueOn < TODAY ? "overdue" : "open";
}

export function daysOverdue(dueOn: string) {
  return Math.max(0, Math.round((Date.parse(TODAY) - Date.parse(dueOn)) / MS_PER_DAY));
}

export function useCustomers() {
  return useAppStore((state) => state.customers);
}

export function useCustomer(id: string | undefined) {
  return useAppStore((state) => state.customers.find((customer) => customer.id === id));
}

export function useInvoices(status?: InvoiceStatus) {
  const invoices = useAppStore((state) => state.invoices);
  const customers = useCustomers();

  return useMemo(() => {
    const names = new Map(customers.map((customer) => [customer.id, customer.company]));
    const views: InvoiceView[] = invoices.map((invoice) => ({
      ...invoice,
      status: invoiceStatus(invoice),
      customerName: names.get(invoice.customerId) ?? "Unknown customer",
    }));

    return status ? views.filter((invoice) => invoice.status === status) : views;
  }, [invoices, customers, status]);
}

export function useInvoice(id: string | undefined) {
  const invoices = useInvoices();
  return useMemo(() => invoices.find((invoice) => invoice.id === id), [invoices, id]);
}

export function useOverdueInvoices() {
  return useInvoices("overdue");
}

export function useSelectedInvoiceId() {
  return useAppStore((state) => state.selectedInvoiceId);
}

export function useOpenInvoice() {
  const navigate = useNavigate();

  return (id: string) => {
    selectInvoice(id);
    navigate(`/invoices/${id}`);
  };
}

export function useTransactions() {
  return useAppStore((state) => state.transactions);
}

export function useTeam() {
  return useAppStore((state) => state.team);
}

export function useProfile() {
  return useAppStore((state) => state.profile);
}

export function useNotificationSettings() {
  return useAppStore((state) => state.notifications);
}

export function useChat() {
  const messages = useAppStore((state) => state.chat);
  const typing = useAppStore((state) => state.supportTyping);
  return { messages, typing };
}
