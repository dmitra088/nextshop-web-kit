const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const count = new Intl.NumberFormat("en-US");
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const weekdayDate = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export const formatPrice = (amount: number) => currency.format(amount);
export const formatCount = (n: number) => count.format(n);

/** "2 Sep" */
export const formatShortDate = (iso: string) => shortDate.format(new Date(iso));
/** "2 Sep 2026" */
export const formatDate = (iso: string) => longDate.format(new Date(iso));
/** "Thu 17 Sep" */
export const formatWeekdayDate = (iso: string) => weekdayDate.format(new Date(iso)).replace(",", "");

/** "★★★★☆" — rounds to the nearest whole star. */
export function stars(rating: number) {
  const filled = Math.round(rating);
  return "★".repeat(filled) + "☆".repeat(5 - filled);
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export const roundMoney = (amount: number) => Math.round(amount * 100) / 100;

/** Services send integer cents (`priceCents`); web-kit's domain types carry dollars, so formatPrice works unchanged. */
export const fromCents = (cents: number) => cents / 100;

/** A dollar input (the catalog's min and max URL filters) as the integer cents a service expects. */
export const toCents = (amount: number) => Math.round(amount * 100);
