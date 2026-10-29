import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageBanner from "@/components/PageBanner";
import ProductCard from "@/components/ProductCard";
import ProductActions from "@/components/shop/ProductActions";
import { stockLabel } from "@/lib/stock";
import Stars from "@/components/Stars";
import { getCategories, getProduct, getProducts } from "@/lib/catalog";
import { naira } from "@/lib/format";

// With Supabase connected, refresh product data every 5 minutes.
export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  return p ? { title: p.name, description: p.description } : { title: "Product not found" };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [product, all, cats] = await Promise.all([getProduct(slug), getProducts(), getCategories()]);
  if (!product) notFound();
  const cat = cats.find((c) => c.slug === product.category);
  const related = all.filter((p) => p.category === product.category && p.id !== product.id).concat(all.filter((p) => p.category !== product.category)).slice(0, 4);
  const off = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;

  return (
    <>
      <PageBanner title={product.name} crumbs={[{ label: "Shop", href: "/shop" }, ...(cat ? [{ label: cat.name, href: `/shop?category=${cat.slug}` }] : []), { label: product.name }]} />
      <section className="mx-auto max-w-site px-4 py-10 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-white">
            <img src={product.image} alt={product.name} className="aspect-square w-full bg-white object-contain p-6" />
            {off > 0 && <span className="absolute left-4 top-4 rounded-full bg-pink px-3 py-1.5 text-xs font-bold text-white">-{off}%</span>}
          </div>
          <div>
            {cat && <Link href={`/shop?category=${cat.slug}`} className="text-xs font-bold uppercase tracking-[0.16em] text-pink">{cat.name}</Link>}
            <h2 className="mt-2 text-3xl font-bold leading-tight text-forest lg:text-[38px]">{product.name}</h2>
            <div className="mt-3 flex items-center gap-3"><Stars rating={product.rating} /><span className="text-sm text-muted">{product.rating}.0 rating</span></div>
            <p className="mt-4 text-3xl font-bold text-price">{naira(product.price)}{product.oldPrice ? <del className="ml-3 text-lg font-normal text-muted">{naira(product.oldPrice)}</del> : null}</p>
            <p className="mt-5 leading-7 text-muted">{product.description}</p>
            <p className="mt-4 text-sm"><span className="font-semibold text-forest">Availability:</span> {stockLabel(product.stock, product.lowStockThreshold) ? <span className="text-pink">{stockLabel(product.stock, product.lowStockThreshold)}</span> : <span className="text-price">In stock</span>}</p>
            <ProductActions product={product} />
            <ul className="mt-8 space-y-2 border-t border-line pt-6 text-sm text-muted">
              <li><span className="font-semibold text-ink">Imported</span> from the UK and US</li>
              <li><span className="font-semibold text-ink">Secure payment</span> by card, transfer or USSD</li>
              <li><span className="font-semibold text-ink">Delivery</span> to your door, cost shown at checkout</li>
            </ul>
          </div>
        </div>

        <div className="mt-16">
          <h2 className="section-title text-center">Related Products</h2>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </div>
      </section>
    </>
  );
}
