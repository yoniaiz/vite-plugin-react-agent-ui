import { createContext, createElement, useContext, useState, type ReactNode } from "react";

export type Review = { id: number; status: string; rating: number };

type ListValue = { data: Review[]; total: number; filter: string; setFilter(filter: string): void };

const ListContext = createContext<ListValue | null>(null);

export function ListBase({ records, children }: { records: Review[]; children?: ReactNode }) {
  const [filter, setFilter] = useState("");
  const data = filter ? records.filter((record) => record.status === filter) : records;
  return createElement(ListContext.Provider, { value: { data, total: data.length, filter, setFilter } }, children);
}

export function useListContext() {
  return useContext(ListContext)!;
}

export function useTheme() {
  return { palette: { mode: "light" }, shadows: ["none", "0 1px 2px"] };
}

export function useNotify() {
  return (message: string) => message;
}
