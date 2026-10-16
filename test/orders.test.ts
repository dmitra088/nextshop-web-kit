import { describe, expect, it } from "vitest";
import {
  DEMO_ADDRESS,
  itemCount,
  MAX_STORED_ORDERS,
  newestFirst,
  nextOrderId,
  parseOrder,
  parseOrders,
  SEED_EMAIL,
  SEED_ORDERS,
  seedOrdersFor,
  statusLabel,
  type Order,
} from "../src/commerce/orders.js";

const placed = (overrides: Partial<Order> = {}): Order => ({
  id: "1002",
  email: "sam@example.com",
  placedAt: "2026-10-16",
  status: "processing",
  deliveryDate: "2026-10-21",
  items: [{ productId: "2", name: "Everyday Wireless Earbuds, 2nd gen", colour: "Sand", qty: 2, price: 89 }],
  subtotal: 178,
  tax: 14.24,
  total: 192.24,
  shipTo: { ...DEMO_ADDRESS, name: "Sam Lee" },
  payment: "UPI",
  ...overrides,
});

describe("SEED_ORDERS", () => {
  it("is the prototype's two-order history for priya@example.com", () => {
    expect(SEED_ORDERS.map((order) => order.id)).toEqual(["1001", "0994"]);
    expect(SEED_ORDERS.every((order) => order.email === SEED_EMAIL)).toBe(true);
    expect(SEED_EMAIL).toBe("priya@example.com");
    expect(SEED_ORDERS.every((order) => parseOrder(order))).toBe(true);
  });
});

describe("seedOrdersFor", () => {
  it("re-addresses the same two orders to the given email", () => {
    const orders = seedOrdersFor("Sam@Example.com");
    expect(orders).toHaveLength(2);
    expect(orders).toEqual(SEED_ORDERS.map((order) => ({ ...order, email: "Sam@Example.com" })));
  });

  it("hands out copies, so the seed history can't be changed through them", () => {
    const [first] = seedOrdersFor("sam@example.com");
    first.items[0].qty = 99;
    first.shipTo.city = "Elsewhere";
    first.status = "processing";
    expect(SEED_ORDERS[0].items[0].qty).toBe(1);
    expect(SEED_ORDERS[0].shipTo.city).toBe("Bengaluru");
    expect(SEED_ORDERS[0].status).toBe("delivered");
    expect(SEED_ORDERS[0].email).toBe(SEED_EMAIL);
  });
});

describe("parseOrders", () => {
  it("returns no orders for anything that isn't an array", () => {
    expect(parseOrders(undefined)).toEqual([]);
    expect(parseOrders({})).toEqual([]);
  });

  it("keeps valid orders and drops malformed ones", () => {
    const valid = placed();
    const orders = parseOrders([
      valid,
      { ...valid, id: "abc" },
      { ...valid, id: "../admin" },
      { ...valid, status: "lost" },
      { ...valid, placedAt: "not a date" },
      { ...valid, deliveryDate: 20261021 },
      { ...valid, items: [] },
      { ...valid, items: [{ productId: "2", name: "x", qty: 0, price: 1 }] },
      { ...valid, items: [{ productId: "2", name: "x", qty: 1.5, price: 1 }] },
      { ...valid, items: [{ productId: "2", name: "x", qty: 1, price: -1 }] },
      { ...valid, shipTo: { ...valid.shipTo, phone: " " } },
      { ...valid, total: "192.24" },
      null,
    ]);
    expect(orders).toEqual([valid]);
  });

  it("drops repeated ids and keeps the newest MAX_STORED_ORDERS", () => {
    const orders = parseOrders(
      ["1009", "1008", "1008", "1007", "1006", "1005", "1004"].map((id) => placed({ id }))
    );
    expect(orders.map((order) => order.id)).toEqual(["1009", "1008", "1007", "1006", "1005"]);
    expect(orders).toHaveLength(MAX_STORED_ORDERS);
  });

  it("strips unknown fields", () => {
    const [order] = parseOrders([{ ...placed(), admin: true, items: [{ ...placed().items[0], extra: 1 }] }]);
    expect(order).not.toHaveProperty("admin");
    expect(order.items[0]).not.toHaveProperty("extra");
  });
});

describe("order helpers", () => {
  it("nextOrderId counts placed orders and the seed history", () => {
    expect(nextOrderId([])).toBe("1002");
    expect(nextOrderId([placed({ id: "1004" }), placed({ id: "1002" })])).toBe("1005");
  });

  it("newestFirst sorts by placement date, then order number", () => {
    const sorted = [...seedOrdersFor("sam@example.com"), placed({ id: "1003" }), placed({ id: "1002" })].sort(
      newestFirst
    );
    expect(sorted.map((order) => order.id)).toEqual(["1003", "1002", "1001", "0994"]);
  });

  it("statusLabel and itemCount", () => {
    // CLDR 38+ abbreviates September as "Sept" in en-GB; older ICU builds say "Sep".
    expect(statusLabel(SEED_ORDERS[0])).toMatch(/^Delivered 6 Sept?$/);
    expect(statusLabel(SEED_ORDERS[1])).toMatch(/^In transit · arrives Thu 17 Sept?$/);
    expect(statusLabel(placed())).toBe("Processing · arrives Wed 21 Oct");
    expect(itemCount(SEED_ORDERS[0])).toBe(2);
    expect(itemCount(placed())).toBe(2);
  });
});
