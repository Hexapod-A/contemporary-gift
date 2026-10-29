import HeroSlider from "@/components/home/HeroSlider";
import PromoBanners from "@/components/home/PromoBanners";
import Features from "@/components/home/Features";
import NewProducts from "@/components/home/NewProducts";
import SpecialProducts from "@/components/home/SpecialProducts";
import WideBanner from "@/components/home/WideBanner";
import ProductLists from "@/components/home/ProductLists";
import { byTag, getProducts } from "@/lib/catalog";

// With Supabase connected, refresh product data every 5 minutes.
export const revalidate = 300;

// Homepage, in the same section order as the old WordPress site.
export default async function Home() {
  const products = await getProducts();
  return (
    <>
      <HeroSlider />
      <PromoBanners />
      <Features />
      <NewProducts products={products} />
      <SpecialProducts products={byTag(products, "special")} />
      <ProductLists
        lists={[
          { title: "Best Seller", items: byTag(products, "bestseller") },
          { title: "Top Rated", items: byTag(products, "toprated") },
        ]}
      />
      <WideBanner />
    </>
  );
}
