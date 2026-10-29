import Link from "next/link";
import type { Product } from "@/data/products";
import { MiniProduct } from "../ProductCard";

// "Best Seller" and "Top Rated" lists, each with a "View more" link.
export default function ProductLists({ lists }: { lists: { title: string; items: Product[] }[] }) {
  return (
    <section className="mx-auto grid max-w-site gap-12 px-4 pt-16 md:grid-cols-2 lg:pt-24">
      {lists.map((l) => (
        <div key={l.title}>
          <h3 className="text-[24px] font-extrabold text-ink">{l.title}</h3>
          <div className="mt-2">
            {l.items.slice(0, 4).map((p) => <MiniProduct key={p.id} product={p} />)}
          </div>
          <Link href="/shop" className="link-cta mt-3">View more <span aria-hidden>&rarr;</span></Link>
        </div>
      ))}
    </section>
  );
}
