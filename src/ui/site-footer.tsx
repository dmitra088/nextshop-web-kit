import ZoneLink from "./zone-link.js";

/** Items without an href point at long-tail pages that aren't built yet; they render as plain text until they are. */
type FooterItem = { label: string; href?: string };

const columns: { title: string; items: FooterItem[] }[] = [
  {
    title: "Shop",
    items: [
      { label: "All departments", href: "/#departments" },
      { label: "All products", href: "/products" },
      { label: "Today's deals", href: "/products?deals=1" },
      { label: "New arrivals", href: "/products?sort=newest" },
    ],
  },
  {
    title: "Orders",
    items: [
      { label: "Track an order", href: "/track" },
      { label: "Your orders", href: "/account/orders" },
      { label: "Returns & refunds", href: "/account/returns" },
      { label: "Delivery information" },
    ],
  },
  {
    title: "Help",
    items: [
      { label: "Help centre" },
      { label: "Contact us" },
      { label: "Payment methods" },
      { label: "Report a problem" },
    ],
  },
  {
    title: "Company",
    items: [{ label: "About NextShop" }, { label: "Sell with us" }, { label: "Careers" }, { label: "Press" }],
  },
];

const legal = ["Privacy", "Terms", "Cookies", "Accessibility"];

/**
 * The footer absorbs the long tail. Cart, checkout and the access zone use the reduced variant: the legal row only.
 * Either way it sits 48px below the page content.
 */
export default function SiteFooter({ variant = "full" }: { variant?: "full" | "reduced" }) {
  return (
    <footer className={`mt-12 border-t ${variant === "full" ? "border-line-1 bg-card" : "border-line-2"}`}>
      {variant === "full" && (
        <div className="page grid grid-cols-2 gap-9 py-10 md:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <span className="text-[19px] font-bold tracking-[-0.02em]">NextShop</span>
            <p className="text-muted max-w-[32ch] text-[13px] leading-[1.65]">
              Twelve departments, 5,000+ products, free 30-day returns on everything.
            </p>
          </div>
          {columns.map((column) => (
            <div key={column.title} className="min-w-0">
              <h2 className="label-mono mb-3.5">{column.title}</h2>
              <ul className="flex flex-col gap-[11px] text-[13.5px]">
                {column.items.map(({ label, href }) => (
                  <li key={label}>
                    {href ? (
                      <ZoneLink href={href} className="hover:underline">
                        {label}
                      </ZoneLink>
                    ) : (
                      <span className="text-muted">{label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <div className={`bg-canvas ${variant === "full" ? "border-line-1 border-t" : ""}`}>
        <div className="page text-muted flex flex-wrap items-center gap-x-6 gap-y-2 py-[18px] text-[12.5px]">
          <span>© 2026 NextShop</span>
          {legal.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
    </footer>
  );
}
