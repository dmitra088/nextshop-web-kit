// Orders: types, the demo history and validation. Client-safe. The `orders` cookie (placed orders) is read and written
// by server/orders.ts.

import { parseAddress, type Address } from "./checkout.js";
import { formatShortDate, formatWeekdayDate } from "./format.js";
import { isFiniteNumber, isRecord, isString } from "./guards.js";

export const ORDERS_COOKIE = "orders";
/** Placed orders kept in the cookie, newest first. */
export const MAX_STORED_ORDERS = 5;

export type OrderItem = { productId: string; name: string; colour?: string; qty: number; price: number };
export type OrderStatus = "processing" | "in-transit" | "delivered";

export type Order = {
  /** Digits only, e.g. "1001". */
  id: string;
  email: string;
  /** ISO date, e.g. "2026-09-02". */
  placedAt: string;
  status: OrderStatus;
  /** Actual date once delivered, estimated before that. */
  deliveryDate: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  shipTo: Address;
  /** Display text from paymentSummary(), e.g. "Card ending 4242". */
  payment: string;
};

export const DEMO_ADDRESS: Address = {
  name: "Priya Nair",
  line1: "41 Residency Rd",
  city: "Bengaluru",
  postcode: "560025",
  phone: "+91 98450 01234",
};

/** The demo account the seed orders belong to; guest tracking finds them with this email. */
export const SEED_EMAIL = "priya@example.com";

/**
 * Order history for the demo account. Every signed-in shopper also sees these as sample history (seedOrdersFor), so the
 * orders, returns, tracking and order-detail screens can be demoed. Treat them as read-only: accessors hand out copies.
 */
export const SEED_ORDERS: readonly Order[] = [
  {
    id: "1001",
    email: SEED_EMAIL,
    placedAt: "2026-09-02",
    status: "delivered",
    deliveryDate: "2026-09-06",
    items: [
      { productId: "1", name: "Studio Over-Ear Monitor, matte black", colour: "Matte black", qty: 1, price: 248 },
      { productId: "15", name: "Braided USB-C Cable, 2 m", qty: 1, price: 18 },
    ],
    subtotal: 266,
    tax: 21.28,
    total: 287.28,
    shipTo: DEMO_ADDRESS,
    payment: "Card ending 4242",
  },
  {
    id: "0994",
    email: SEED_EMAIL,
    placedAt: "2026-08-24",
    status: "in-transit",
    deliveryDate: "2026-09-17",
    items: [{ productId: "6", name: "Sport Clip Earphone, sweatproof", colour: "Slate", qty: 1, price: 64 }],
    subtotal: 64,
    tax: 5.12,
    total: 69.12,
    shipTo: DEMO_ADDRESS,
    payment: "UPI",
  },
];

const copyOrder = (order: Order, email = order.email): Order => ({
  ...order,
  email,
  items: order.items.map((item) => ({ ...item })),
  shipTo: { ...order.shipTo },
});

/** The seed orders re-addressed to `email`: the sample history every signed-in shopper sees. Fresh copies each call. */
export const seedOrdersFor = (email: string): Order[] => SEED_ORDERS.map((order) => copyOrder(order, email));

const ORDER_ID = /^\d{1,12}$/;
const STATUSES: readonly string[] = ["processing", "in-transit", "delivered"] satisfies OrderStatus[];

// Intl.DateTimeFormat#format throws on an invalid date, so an unparseable date from the cookie would crash the page.
const isDate = (value: unknown): value is string =>
  isString(value) && value.length <= 32 && !Number.isNaN(Date.parse(value));

function parseItem(value: unknown): OrderItem | undefined {
  if (!isRecord(value) || !isString(value.productId) || !isString(value.name)) return undefined;
  if (!isFiniteNumber(value.qty) || !Number.isInteger(value.qty) || value.qty < 1) return undefined;
  if (!isFiniteNumber(value.price) || value.price < 0) return undefined;
  const item: OrderItem = { productId: value.productId, name: value.name, qty: value.qty, price: value.price };
  if (isString(value.colour)) item.colour = value.colour;
  return item;
}

/** Validates one order. Returns undefined unless every field has the right shape. */
export function parseOrder(value: unknown): Order | undefined {
  if (!isRecord(value) || !Array.isArray(value.items)) return undefined;
  const { id, email, placedAt, status, deliveryDate, subtotal, tax, total, payment } = value;
  if (!isString(id) || !ORDER_ID.test(id) || !isString(email) || !isString(payment)) return undefined;
  if (!isString(status) || !STATUSES.includes(status) || !isDate(placedAt) || !isDate(deliveryDate)) return undefined;
  if (!isFiniteNumber(subtotal) || !isFiniteNumber(tax) || !isFiniteNumber(total)) return undefined;
  const shipTo = parseAddress(value.shipTo);
  const items = value.items.map(parseItem);
  if (!shipTo || !items.length || items.some((item) => item === undefined)) return undefined;
  return {
    id,
    email,
    placedAt,
    status: status as OrderStatus,
    deliveryDate,
    items: items as OrderItem[],
    subtotal,
    tax,
    total,
    shipTo,
    payment,
  };
}

/** Validates the placed orders read back from the cookie: invalid and repeated ids are dropped, MAX_STORED_ORDERS kept. */
export function parseOrders(value: unknown): Order[] {
  if (!Array.isArray(value)) return [];
  const orders: Order[] = [];
  for (const raw of value) {
    if (orders.length === MAX_STORED_ORDERS) break;
    const order = parseOrder(raw);
    if (order && !orders.some((other) => other.id === order.id)) orders.push(order);
  }
  return orders;
}

/** Sort comparator: newest placement first, then the higher order number. */
export const newestFirst = (a: Order, b: Order) =>
  b.placedAt.localeCompare(a.placedAt) || Number(b.id) - Number(a.id);

/**
 * The id for a new order. Pass every placed order in the cookie, not just one shopper's (server/orders has
 * nextPlacedOrderId() for that); the seed ids always count too, so a new order never collides with the sample history.
 */
export const nextOrderId = (orders: readonly Order[]) =>
  String(Math.max(0, ...[...orders, ...SEED_ORDERS].map((order) => Number(order.id) || 0)) + 1);

/** "Delivered 6 Sep", "In transit · arrives Thu 17 Sep", "Processing · arrives Sun 20 Sep" */
export function statusLabel(order: Order) {
  if (order.status === "delivered") return `Delivered ${formatShortDate(order.deliveryDate)}`;
  const arrives = `arrives ${formatWeekdayDate(order.deliveryDate)}`;
  return order.status === "in-transit" ? `In transit · ${arrives}` : `Processing · ${arrives}`;
}

export const itemCount = (order: Order) => order.items.reduce((sum, item) => sum + item.qty, 0);
