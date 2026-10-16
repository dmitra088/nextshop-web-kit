import type { Cart } from "../commerce/cart.js";
import { shortName } from "../commerce/catalog.js";
import { formatPrice } from "../commerce/format.js";

/** Subtotal, free delivery, tax and the total, as every summary panel shows them. */
export function Totals({ subtotal, tax, total }: { subtotal: number; tax: number; total: number }) {
  return (
    <>
      <dl className="border-line-2 text-muted flex flex-col gap-2 border-t pt-3.5 text-[13.5px]">
        <div className="flex">
          <dt>Subtotal</dt>
          <dd className="text-ink ml-auto">{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex">
          <dt>Delivery</dt>
          <dd className="text-ink ml-auto">Free</dd>
        </div>
        <div className="flex">
          <dt>Tax</dt>
          <dd className="text-ink ml-auto">{formatPrice(tax)}</dd>
        </div>
      </dl>
      <p className="border-line-3 flex items-baseline border-t pt-3.5">
        <span className="text-[15px] font-semibold">Total</span>
        <span className="ml-auto text-[22px] font-semibold tracking-[-0.02em]">{formatPrice(total)}</span>
      </p>
    </>
  );
}

/** The checkout steps' side panel: each cart line, then Totals. */
export default function OrderSummary({ cart }: { cart: Cart }) {
  return (
    <aside
      aria-labelledby="order-summary-title"
      className="border-line-2 bg-panel flex min-w-0 flex-col gap-4 self-start rounded-md border p-[22px]"
    >
      <h2 id="order-summary-title" className="text-[16px] font-semibold">
        Order summary
      </h2>
      <ul className="flex flex-col gap-3">
        {cart.lines.map((line) => (
          <li key={`${line.productId}-${line.colour ?? ""}`} className="flex items-center gap-3">
            <span aria-hidden="true" className="stripes size-[52px] flex-none rounded" />
            <p className="text-muted min-w-0 text-[13px] leading-[1.45]">
              <strong className="text-ink font-semibold">{shortName(line.product)}</strong>
              <br />
              {[line.colour, `Qty ${line.qty}`].filter(Boolean).join(" · ")}
            </p>
            <span className="ml-auto text-[13.5px] font-semibold">{formatPrice(line.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <Totals subtotal={cart.subtotal} tax={cart.tax} total={cart.total} />
    </aside>
  );
}
