import { categories as demoCategories, products as demoProducts, type Category, type Product } from "@/data/products";
import { getSupabase } from "./supabase";

type ProductRow = {
  id: number; slug: string; name: string; category_slug: string; price: number; old_price: number | null;
  image: string; rating: number | null; description: string | null; tags: string[] | null; stock: number | null; low_stock_threshold?: number | null;
};

const fromRow = (r: ProductRow): Product => ({
  id: r.id, slug: r.slug, name: r.name, category: r.category_slug, price: r.price, oldPrice: r.old_price,
  image: r.image, rating: r.rating ?? 5, description: r.description ?? "", tags: r.tags ?? [], stock: r.stock ?? 0,
  lowStockThreshold: r.low_stock_threshold ?? undefined,
});

/** Products from Supabase when connected, otherwise the demo list in data/products.ts. */
export async function getProducts(): Promise<Product[]> {
  const sb = getSupabase();
  if (!sb) return demoProducts;
  const { data, error } = await sb.from("products").select("*").eq("active", true).order("id");
  if (error || !data?.length) return demoProducts;
  return (data as ProductRow[]).map(fromRow);
}

export async function getCategories(): Promise<Category[]> {
  const sb = getSupabase();
  if (!sb) return demoCategories;
  const { data, error } = await sb.from("categories").select("slug,name").order("id");
  if (error || !data?.length) return demoCategories;
  return data as Category[];
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return (await getProducts()).find((p) => p.slug === slug);
}

export const byTag = (list: Product[], tag: string) => list.filter((p) => p.tags.includes(tag));
