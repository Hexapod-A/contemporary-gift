import Link from "next/link";
import type { Product } from "@/data/products";
import { naira } from "@/lib/format";
import { stockState } from "@/lib/stock";
import { AddToCartLink, WishButton } from "./AddToCart";

// Product card as on the old homepage: large photo, centred name, price, "Add to cart" link.
export default function ProductCard({ product }: { product: Product }) {
  const off = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
  const st = stockState(product.stock, product.lowStockThreshold);
  return (
    <article className="group relative flex flex-col bg-white px-2 pb-6 text-center">
      <div className="relative overflow-hidden">
        <Link href={`/product/${product.slug}`} className="block">
          <img src={product.image} alt={product.name} loading="lazy" className="mx-auto aspect-square w-full max-w-[340px] object-contain transition duration-500 group-hover:scale-105" />
        </Link>
        {off > 0 && <span className="absolute left-2 top-2 rounded-full bg-pink px-2.5 py-1 text-[11px] font-bold text-white">-{off}%</span>}
        <WishButton id={product.id} className="absolute right-2 top-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100" />
      </div>
      <h3 className="mt-4 text-[15px] font-medium leading-snug text-[#555]">
        <Link href={`/product/${product.slug}`} className="hover:text-pink">{product.name}</Link>
      </h3>
      <p className="mt-2 text-[15px] font-bold text-ink">
        {product.oldPrice ? <del className="mr-2 font-normal text-muted">{naira(product.oldPrice)}</del> : null}
        {naira(product.price)}
      </p>
      {st.kind === "low" && <p className="mt-1 text-[12px] font-semibold text-pink">Only {st.left} left</p>}
      <div className="mt-3"><AddToCartLink product={product} /></div>
    </article>
  );
}

// Small list row used in the "Best Seller" and "Top Rated" lists.
export function MiniProduct({ product }: { product: Product }) {
  return (
    <article className="flex items-center gap-4 py-4">
      <Link href={`/product/${product.slug}`} className="shrink-0">
        <img src={product.image} alt={product.name} loading="lazy" className="h-[88px] w-[88px] object-contain" />
      </Link>
      <div className="min-w-0 text-left">
        <h4 className="text-[15px] font-medium leading-snug text-[#555]"><Link href={`/product/${product.slug}`} className="hover:text-pink">{product.name}</Link></h4>
        <p className="mt-1.5 text-[15px] font-bold text-ink">{naira(product.price)}</p>
      </div>
    </article>
  );
}
