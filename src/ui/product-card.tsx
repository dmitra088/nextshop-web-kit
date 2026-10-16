import type { Product } from "../commerce/catalog.js";
import { formatCount, formatPrice, stars } from "../commerce/format.js";
import ZoneLink from "./zone-link.js";

/** "★★★★☆ 1,284", with the rating spelled out for screen readers. */
export function Rating({ product, className = "text-[12px] text-subtle" }: { product: Product; className?: string }) {
  return (
    <p className={className}>
      <span aria-hidden="true">{stars(product.rating)} </span>
      <span className="sr-only">Rated {product.rating} out of 5 from </span>
      {formatCount(product.reviews)}
      <span className="sr-only"> reviews</span>
    </p>
  );
}

type ProductCardProps = {
  product: Product;
  /** The wishlist's card: image, name and price only (no rating, no compare-at price), all underlined on hover. */
  compact?: boolean;
};

export default function ProductCard({ product, compact = false }: ProductCardProps) {
  return (
    <article className="group relative flex flex-col gap-2.5">
      <div aria-hidden="true" className="stripes aspect-square rounded-[5px]" />
      <h3 className="text-[13.5px] leading-[1.45]">
        {/* The link's ::after covers the whole card, so the image and price are clickable too. */}
        <ZoneLink href={`/products/${product.id}`} className="group-hover:underline after:absolute after:inset-0">
          {product.name}
        </ZoneLink>
      </h3>
      {!compact && <Rating product={product} />}
      <p className="flex items-baseline gap-2">
        <span className={`text-[15px] font-semibold ${compact ? "group-hover:underline" : ""}`}>
          {formatPrice(product.price)}
        </span>
        {!compact && product.compareAt && <s className="text-subtle text-[12px]">{formatPrice(product.compareAt)}</s>}
      </p>
    </article>
  );
}

/** 2 / 3 / 4 columns at mobile / sm / lg. */
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-[22px]">
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
