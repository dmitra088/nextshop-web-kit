import { beforeEach, describe, expect, it, vi } from "vitest";

// The stores run against an in-memory cookie jar: next/headers is mocked and server-only (which throws outside React
// Server Components) is stubbed.
const jar = vi.hoisted(() => new Map<string, { value: string; options?: Record<string, unknown> }>());

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, options?: Record<string, unknown>) => void jar.set(name, { value, options }),
    delete: (name: string) => void jar.delete(name),
  }),
}));

const auth = vi.hoisted(() => {
  class AuthUnavailableError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "AuthUnavailableError";
    }
  }
  return { AuthUnavailableError, getSession: vi.fn() };
});
vi.mock("../src/auth/server.js", () => auth);

const { products } = await import("../src/commerce/catalog.js");
const { DEMO_ADDRESS, SEED_EMAIL } = await import("../src/commerce/orders.js");
const { cookieBytes, CookieTooLargeError, MAX_COOKIE_BYTES, readJsonCookie, writeJsonCookie } = await import(
  "../src/server/cookie-store.js"
);
const { clearCart, getCart, getCartLines, writeCartLines } = await import("../src/server/cart.js");
const { clearCheckout, getCheckout, writeCheckout } = await import("../src/server/checkout.js");
const { findOrderForGuest, getOrderFor, getOrdersFor, getPlacedOrders, nextPlacedOrderId, savePlacedOrder } =
  await import("../src/server/orders.js");
const { getWishlist, writeWishlistIds } = await import("../src/server/wishlist.js");
const { getShellData } = await import("../src/server/shell.js");

type Order = import("../src/commerce/orders.js").Order;

const order = (id: string, email: string, placedAt = "2026-10-16", items = 1): Order => ({
  id,
  email,
  placedAt,
  status: "processing",
  deliveryDate: "2026-10-21",
  items: products.slice(0, items).map((product) => ({
    productId: product.id,
    name: product.name,
    colour: product.colours?.[0]?.name,
    qty: 1,
    price: product.price,
  })),
  subtotal: 100,
  tax: 8,
  total: 108,
  shipTo: DEMO_ADDRESS,
  payment: "UPI",
});

beforeEach(() => {
  jar.clear();
  auth.getSession.mockReset();
});

describe("cookie-store", () => {
  it("writes JSON with the contract's attributes and reads it back through a parser", async () => {
    await writeJsonCookie("wishlist", ["1", "2"]);
    expect(jar.get("wishlist")?.value).toBe('["1","2"]');
    expect(jar.get("wishlist")?.options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      secure: false,
    });
    expect(await readJsonCookie("wishlist", (value) => value)).toEqual(["1", "2"]);
  });

  it("hands the parser undefined for a missing or malformed cookie", async () => {
    expect(await readJsonCookie("cart", (value) => value)).toBeUndefined();
    jar.set("cart", { value: "{not json" });
    expect(await readJsonCookie("cart", (value) => value)).toBeUndefined();
  });

  it("refuses a value the browser would drop", async () => {
    const big = "x".repeat(MAX_COOKIE_BYTES);
    expect(cookieBytes("big", big)).toBeGreaterThan(MAX_COOKIE_BYTES);
    await expect(writeJsonCookie("big", big)).rejects.toBeInstanceOf(CookieTooLargeError);
    expect(jar.has("big")).toBe(false);
  });
});

describe("cart store", () => {
  it("validates on write and prices on read", async () => {
    const stored = await writeCartLines([
      { productId: "1", qty: 12, colour: "Sand" },
      { productId: "999", qty: 1 },
    ]);
    expect(stored).toEqual([{ productId: "1", qty: 10, colour: "Sand" }]);
    expect(await getCartLines()).toEqual(stored);
    const cart = await getCart();
    expect(cart).toMatchObject({ count: 10, subtotal: 2480, tax: 198.4, total: 2678.4 });
  });

  it("drops the newest lines once the cookie would outgrow its byte budget", async () => {
    const coloured = products.filter((product) => product.colours?.length);
    const lines = [...coloured, ...products]
      .slice(0, 50)
      .map((product) => ({ productId: product.id, qty: 10, colour: product.colours?.[0]?.name }));
    const stored = await writeCartLines(lines);
    expect(stored.length).toBeLessThanOrEqual(50);
    expect(cookieBytes("cart", stored)).toBeLessThanOrEqual(MAX_COOKIE_BYTES);
    expect(stored).toEqual((await getCartLines()).slice(0, stored.length));
    expect(stored[0].productId).toBe(lines[0].productId);
  });

  it("clears", async () => {
    await writeCartLines([{ productId: "1", qty: 1 }]);
    await clearCart();
    expect((await getCart()).count).toBe(0);
  });
});

describe("checkout store", () => {
  it("stores only valid progress and clears it", async () => {
    expect(await getCheckout()).toEqual({});
    const stored = await writeCheckout({
      address: { ...DEMO_ADDRESS, city: "" },
      payment: { method: "card", last4: "4242" },
    });
    expect(stored).toEqual({ payment: { method: "card", last4: "4242" } });
    await writeCheckout({ address: DEMO_ADDRESS, payment: { method: "upi" } });
    expect(await getCheckout()).toEqual({ address: DEMO_ADDRESS, payment: { method: "upi" } });
    await clearCheckout();
    expect(await getCheckout()).toEqual({});
  });
});

describe("wishlist store", () => {
  it("dedupes and drops unknown products", async () => {
    expect(await writeWishlistIds(["3", "3", "999", "1"])).toEqual(["3", "1"]);
    expect((await getWishlist()).map((product) => product.id)).toEqual(["3", "1"]);
  });
});

describe("orders store", () => {
  it("shows a shopper their own placed orders plus the seed history re-addressed to them", async () => {
    await savePlacedOrder(order("1002", "Sam@Example.com", "2026-10-01"));
    await savePlacedOrder(order("1003", "alex@example.com", "2026-10-02"));

    const sams = await getOrdersFor("sam@example.com ");
    expect(sams.map((o) => o.id)).toEqual(["1002", "1001", "0994"]);
    expect(sams.slice(1).every((o) => o.email === "sam@example.com ")).toBe(true);

    expect(await getOrderFor("#1002", "sam@example.com")).toMatchObject({ id: "1002" });
    expect(await getOrderFor("1001", "sam@example.com")).toMatchObject({ id: "1001", status: "delivered" });
    expect(await getOrderFor("1003", "sam@example.com")).toBeUndefined();
  });

  it("finds orders for guest tracking by number and the email they were placed with", async () => {
    await savePlacedOrder(order("1002", "sam@example.com"));
    expect(await findOrderForGuest(" #1002 ", "SAM@example.com")).toMatchObject({ id: "1002" });
    expect(await findOrderForGuest("1001", SEED_EMAIL)).toMatchObject({ id: "1001", email: SEED_EMAIL });
    expect(await findOrderForGuest("0994", "Priya@Example.com")).toMatchObject({ id: "0994" });
    expect(await findOrderForGuest("1001", "sam@example.com")).toBeUndefined();
    expect(await findOrderForGuest("1002", "alex@example.com")).toBeUndefined();
    expect(await findOrderForGuest("", SEED_EMAIL)).toBeUndefined();
  });

  it("numbers new orders past every placed order and the seeds", async () => {
    expect(await nextPlacedOrderId()).toBe("1002");
    await savePlacedOrder(order("1002", "alex@example.com"));
    expect(await nextPlacedOrderId()).toBe("1003");
  });

  it("prepends, replaces a repeated id, and keeps the newest five", async () => {
    for (const id of ["1002", "1003", "1004", "1005", "1006", "1007"]) {
      expect(await savePlacedOrder(order(id, "sam@example.com"))).toBe(true);
    }
    await savePlacedOrder({ ...order("1006", "sam@example.com"), status: "delivered" });
    const placed = await getPlacedOrders();
    expect(placed.map((o) => o.id)).toEqual(["1006", "1007", "1005", "1004", "1003"]);
    expect(placed[0].status).toBe("delivered");
  });

  it("drops the oldest orders to stay under the byte budget, and refuses an order too big to store", async () => {
    for (const id of ["1002", "1003", "1004", "1005"]) await savePlacedOrder(order(id, "sam@example.com", undefined, 8));
    const placed = await getPlacedOrders();
    expect(placed[0].id).toBe("1005");
    expect(cookieBytes("orders", placed)).toBeLessThanOrEqual(MAX_COOKIE_BYTES);

    expect(await savePlacedOrder(order("1006", "sam@example.com", undefined, 40))).toBe(false);
    expect((await getPlacedOrders()).map((o) => o.id)).toEqual(placed.map((o) => o.id));
  });

  it("throws for an order that isn't Order-shaped", async () => {
    await expect(savePlacedOrder({ ...order("1002", "sam@example.com"), id: "A-1" })).rejects.toBeInstanceOf(TypeError);
  });
});

describe("getShellData", () => {
  const user = { id: "u1", name: "Sam Lee", email: "sam@example.com", emailVerified: true, createdAt: "2026-01-01" };
  const session = { user, session: { id: "s1", userId: "u1", expiresAt: "2026-11-15" } };

  it("collects the session, cart and wishlist for the chrome", async () => {
    auth.getSession.mockResolvedValue(session);
    await writeCartLines([{ productId: "15", qty: 2 }]);
    await writeWishlistIds(["1", "2", "3"]);
    expect(await getShellData()).toEqual({
      session,
      authUnavailable: false,
      cartCount: 2,
      cartSubtotal: 36,
      wishlistCount: 3,
    });
  });

  it("renders signed out when auth-service is unavailable", async () => {
    auth.getSession.mockRejectedValue(new auth.AuthUnavailableError("auth-service responded 503"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await getShellData()).toMatchObject({ session: null, authUnavailable: true, cartCount: 0 });
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("lets any other failure through", async () => {
    auth.getSession.mockRejectedValue(new Error("boom"));
    await expect(getShellData()).rejects.toThrow("boom");
  });
});
