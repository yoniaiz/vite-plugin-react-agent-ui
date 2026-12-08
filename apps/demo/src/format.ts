const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export function formatMoney(amount: number) {
  return currency.format(amount);
}

export function formatDate(isoDate: string) {
  return date.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}
