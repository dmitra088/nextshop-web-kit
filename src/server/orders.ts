import "server-only";
import {
  MAX_STORED_ORDERS,
  newestFirst,
  nextOrderId,
  ORDERS_COOKIE,
  parseOrder,
  parseOrders,
  SEED_EMAIL,
  seedOrdersFor,
  type Order,
} from "../commerce/orders.js";
import { fitsInCookie, readJsonCookie, writeJsonCookie } from "./cookie-store.js";

const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Order numbers are typed with or without the "#" the UI shows. */
const normaliseId = (id: string) => id.trim().replace(/^#/, "");

/** Every placed order in this browser's `orders` cookie, whoever placed it. Newest first, at most MAX_STORED_ORDERS. */
export const getPlacedOrders = (): Promise<Order[]> => readJsonCookie(ORDERS_COOKIE, parseOrders);

/**
 * A signed-in shopper's orders: the placed orders whose email matches (case-insensitively) plus the seed orders
 * re-addressed to them as sample history. Newest first.
 */
export async function getOrdersFor(email: string): Promise<Order[]> {
  const placed = (await getPlacedOrders()).filter((order) => sameEmail(order.email, email));
  const samples = seedOrdersFor(email).filter((sample) => !placed.some((order) => order.id === sample.id));
  return [...placed, ...samples].sort(newestFirst);
}

/** One of getOrdersFor(email), by order number ("1001" or "#1001"). */
export async function getOrderFor(id: string, email: string): Promise<Order | undefined> {
  const wanted = normaliseId(id);
  return (await getOrdersFor(email)).find((order) => order.id === wanted);
}

/**
 * Guest tracking (the public /track page): the order number plus the email it was placed with, no sign-in. Searches
 * every placed order in the cookie and the seed orders under their own address, priya@example.com.
 */
export async function findOrderForGuest(id: string, email: string): Promise<Order | undefined> {
  const wanted = normaliseId(id);
  if (!wanted || !email.trim()) return undefined;
  const orders = [...(await getPlacedOrders()), ...seedOrdersFor(SEED_EMAIL)];
  return orders.find((order) => order.id === wanted && sameEmail(order.email, email));
}

/**
 * The id for a new order: one past every placed order in this browser (whoever placed it) and the seed history. Use it
 * rather than nextOrderId(getOrdersFor(email)), which can't see other accounts' orders in the same cookie.
 */
export async function nextPlacedOrderId(): Promise<string> {
  return nextOrderId(await getPlacedOrders());
}

/**
 * Stores a newly placed order (Server Functions only): prepends it, replaces an order with the same id, keeps
 * MAX_STORED_ORDERS, and drops the oldest while the cookie is over its byte budget. Returns false, storing nothing, when
 * the order alone is too large for a cookie (dozens of lines). Throws a TypeError for an order that isn't Order-shaped,
 * since the cookie reader would silently discard it. Take the id from nextPlacedOrderId().
 */
export async function savePlacedOrder(order: Order): Promise<boolean> {
  const valid = parseOrder(order);
  if (!valid) throw new TypeError(`savePlacedOrder: order ${String(order?.id)} doesn't match the Order shape.`);
  const placed = (await getPlacedOrders()).filter((other) => other.id !== valid.id);
  const orders = [valid, ...placed].slice(0, MAX_STORED_ORDERS);
  while (orders.length > 1 && !fitsInCookie(ORDERS_COOKIE, orders)) orders.pop();
  if (!fitsInCookie(ORDERS_COOKIE, orders)) return false;
  await writeJsonCookie(ORDERS_COOKIE, orders);
  return true;
}
