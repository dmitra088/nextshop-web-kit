import { formatAddress } from "../commerce/checkout.js";
import { formatDate, formatPrice } from "../commerce/format.js";
import type { Order } from "../commerce/orders.js";
import { Totals } from "./order-summary.js";
import ZoneLink from "./zone-link.js";

/** An order's lines, as on the order confirmation and order detail pages. */
export function OrderItems({ order }: { order: Order }) {
  return (
    <ul className="divide-line-1 border-line-1 min-w-0 divide-y border-y">
      {order.items.map((item, index) => (
        // Orders never reorder, and the index keeps keys unique even if a cookie repeats a line.
        <li key={`${index}-${item.productId}`} className="flex items-center gap-4 py-4">
          <span aria-hidden="true" className="stripes size-16 flex-none rounded" />
          <div className="min-w-0 flex-1 text-sm leading-normal">
            <ZoneLink
              href={`/products/${item.productId}`}
              className="inline-block leading-[normal] font-semibold hover:underline"
            >
              {item.name}
            </ZoneLink>
            <p className="text-muted text-[13px]">
              {[item.colour, `Qty ${item.qty}`, `${formatPrice(item.price)} each`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <span className="text-sm font-semibold">{formatPrice(item.price * item.qty)}</span>
        </li>
      ))}
    </ul>
  );
}

/** The side panel: placed date, ship-to, payment and Totals. */
export function OrderFacts({ order }: { order: Order }) {
  return (
    <aside
      aria-label={`Order ${order.id} details`}
      className="border-line-2 bg-panel flex min-w-0 flex-col gap-4 self-start rounded-md border p-[22px]"
    >
      <dl className="flex flex-col gap-3 text-[13.5px] leading-normal">
        <div>
          <dt className="label-mono mb-1.5">Placed</dt>
          <dd>{formatDate(order.placedAt)}</dd>
        </div>
        <div>
          <dt className="label-mono mb-1.5">Ship to</dt>
          <dd>
            {order.shipTo.name}
            <br />
            <span className="text-muted">
              {formatAddress(order.shipTo)}, {order.shipTo.phone}
            </span>
          </dd>
        </div>
        <div>
          <dt className="label-mono mb-1.5">Payment</dt>
          <dd>{order.payment}</dd>
        </div>
      </dl>
      <Totals subtotal={order.subtotal} tax={order.tax} total={order.total} />
    </aside>
  );
}
