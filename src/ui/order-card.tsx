import type { ReactNode } from "react";
import { formatDate, formatPrice } from "../commerce/format.js";
import { statusLabel, type Order, type OrderStatus } from "../commerce/orders.js";
import ZoneLink from "./zone-link.js";

/** Text colour class for an order's status label. */
export const statusTone: Record<OrderStatus, string> = {
  delivered: "text-success",
  "in-transit": "text-deal",
  processing: "text-deal",
};

type OrderCardProps = {
  order: Order;
  /** Only the "View order" button, as on the account overview's "Most recent order". */
  compact?: boolean;
  /**
   * Replaces the default "Buy again" link (to the first item's product page) on delivered orders, e.g. with a form that
   * adds the items back to the cart through the zone's own Server Action.
   */
  buyAgain?: ReactNode;
};

export default function OrderCard({ order, compact = false, buyAgain }: OrderCardProps) {
  const [first, ...rest] = order.items;

  return (
    <article aria-label={`Order ${order.id}`} className="border-line-2 overflow-hidden rounded-md border">
      <div className="border-line-1 bg-canvas text-muted flex flex-wrap items-center gap-8 border-b px-[18px] py-[13px] text-[12.5px]">
        <span>
          <strong className="text-ink font-semibold">Order</strong> <span className="font-mono">{order.id}</span>
        </span>
        <span>
          <strong className="text-ink font-semibold">Placed</strong> {formatDate(order.placedAt)}
        </span>
        <span>
          <strong className="text-ink font-semibold">Total</strong> {formatPrice(order.total)}
        </span>
        <span className={`ml-auto font-semibold ${statusTone[order.status]}`}>{statusLabel(order)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-4 p-[18px]">
        <span aria-hidden="true" className="stripes size-16 flex-none rounded" />
        <div className="min-w-[170px] flex-1 text-sm leading-normal">
          <p className="font-semibold">{first.name.split(",")[0]}</p>
          <p className="text-muted text-[13px]">
            {[first.colour, `Qty ${first.qty}`, formatPrice(first.price)].filter(Boolean).join(" · ")}
            {rest.length > 0 && ` · +${rest.length} more ${rest.length === 1 ? "item" : "items"}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {!compact &&
            (order.status === "delivered" ? (
              <>
                {buyAgain ?? (
                  <ZoneLink
                    href={`/products/${first.productId}`}
                    className="btn btn-secondary btn-sm border-line-3 font-medium"
                  >
                    Buy again
                  </ZoneLink>
                )}
                <ZoneLink
                  href={`/account/returns/new?order=${order.id}`}
                  className="btn btn-secondary btn-sm border-line-3 font-medium"
                >
                  Start a return
                </ZoneLink>
              </>
            ) : (
              <ZoneLink
                href={`/account/orders/${order.id}#tracking`}
                className="btn btn-secondary btn-sm border-line-3 font-medium"
              >
                Track parcel
              </ZoneLink>
            ))}
          <ZoneLink href={`/account/orders/${order.id}`} className="btn btn-primary btn-sm">
            View order<span className="sr-only"> {order.id}</span>
          </ZoneLink>
        </div>
      </div>
    </article>
  );
}
