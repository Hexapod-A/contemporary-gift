import Link from "next/link";
import { categories, type Product } from "@/data/products";
import { naira } from "@/lib/format";
import { AddToCartLink } from "../AddToCart";
import { stockLabel } from "@/lib/stock";

// "Our Offer / Special Products": bordered cards with category, name, short text, price.
export default function SpecialProducts({ products }: { products: Product[] }) {
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? "";
  return (
    <section aria-labelledby="special-title" className="mx-auto max-w-site px-4 pt-16 lg:pt-24">
      <div className="text-center">
        <p className="section-sub">Our Offer</p>
        <h2 id="special-title" className="section-title">Special Products</h2>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {products.slice(0, 4).map((p) => (
          <article key={p.id} className="rounded-lg border border-line bg-white p-5 text-left">
            <Link href={`/product/${p.slug}`} className="block overflow-hidden">
              <img src={p.image} alt={p.name} loading="lazy" className="mx-auto aspect-square w-full max-w-[300px] object-contain transition duration-500 hover:scale-105" />
            </Link>
            <p className="mt-4 text-xs text-muted">{catName(p.category)}</p>
            <h3 className="mt-1 text-[15px] font-semibold leading-snug text-ink"><Link href={`/product/${p.slug}`} className="hover:text-pink">{p.name}</Link></h3>
            <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-muted">{p.description}</p>
            <p className="mt-3 text-[15px] font-bold text-ink">{naira(p.price)}</p>
            {stockLabel(p.stock, p.lowStockThreshold) === `Only ${p.stock} left` && <p className="mt-1 text-[12px] font-semibold text-pink">Only {p.stock} left</p>}
            <div className="mt-3"><AddToCartLink product={p} /></div>
          </article>
        ))}
      </div>
    </section>
  );
}
