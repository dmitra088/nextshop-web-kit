// Checkout progress: types, constants and validation. Client-safe. Reading and writing the `checkout` cookie lives in
// server/checkout.ts.

import { isRecord } from "./guards.js";

export const CHECKOUT_COOKIE = "checkout";

export type Address = { name: string; line1: string; city: string; postcode: string; phone: string };
export type PaymentMethod = "card" | "upi" | "netbanking";
export type Payment = { method: PaymentMethod; last4?: string };
export type CheckoutState = { address?: Address; payment?: Payment };

export const PAYMENT_METHODS: Record<PaymentMethod, string> = { card: "Card", upi: "UPI", netbanking: "Net banking" };

export const ADDRESS_FIELDS = ["name", "line1", "city", "postcode", "phone"] as const;

/** The checkout steps in order. Each step's page is the step's path. */
export const CHECKOUT_STEPS = ["/checkout/shipping", "/checkout/payment", "/checkout/review"] as const;
export type CheckoutStep = (typeof CHECKOUT_STEPS)[number];

export function parseAddress(value: unknown): Address | undefined {
  if (!isRecord(value)) return undefined;
  const fields = ADDRESS_FIELDS.map((key) => [key, value[key]] as const);
  return fields.every(([, field]) => typeof field === "string" && field.trim())
    ? (Object.fromEntries(fields) as Address)
    : undefined;
}

export const isPaymentMethod = (value: unknown): value is PaymentMethod =>
  typeof value === "string" && Object.hasOwn(PAYMENT_METHODS, value);

/** Only the method and a card's last four digits are ever kept; anything else in the value is dropped. */
export function parsePayment(value: unknown): Payment | undefined {
  if (!isRecord(value) || !isPaymentMethod(value.method)) return undefined;
  const last4 = typeof value.last4 === "string" && /^\d{4}$/.test(value.last4) ? value.last4 : undefined;
  return last4 ? { method: value.method, last4 } : { method: value.method };
}

/** Validates checkout progress read back from the client-controlled cookie. Invalid parts are dropped, not repaired. */
export function parseCheckout(value: unknown): CheckoutState {
  if (!isRecord(value)) return {};
  const state: CheckoutState = {};
  const address = parseAddress(value.address);
  const payment = parsePayment(value.payment);
  if (address) state.address = address;
  if (payment) state.payment = payment;
  return state;
}

/** /checkout resumes an abandoned checkout at the first step the shopper hasn't completed. */
export function firstIncompleteStep(state: CheckoutState): CheckoutStep {
  if (!state.address) return CHECKOUT_STEPS[0];
  if (!state.payment) return CHECKOUT_STEPS[1];
  return CHECKOUT_STEPS[2];
}

/** "41 Residency Rd, Bengaluru 560025" */
export const formatAddress = (address: Address) => `${address.line1}, ${address.city} ${address.postcode}`;

/** "Card ending 4242", "UPI", "Net banking" */
export const paymentSummary = (payment: Payment) =>
  payment.method === "card" && payment.last4 ? `Card ending ${payment.last4}` : PAYMENT_METHODS[payment.method];
