import Link from "next/link";

// Two image banners under the hero (pink groceries banner, green kitchen banner).
export default function PromoBanners() {
  return (
    <section aria-label="Offers" className="mx-auto grid max-w-site gap-5 px-4 pt-6 md:grid-cols-2 lg:gap-7 lg:pt-8">
      <Link href="/shop?category=package-foods" className="block overflow-hidden rounded-xl bg-[#f6dde6]">
        <img src="/images/banner-pink.jpg" alt="Rice, atta flour, dal and cooking oil" className="aspect-[1128/834] w-full object-cover transition duration-500 hover:scale-105" />
      </Link>
      <Link href="/shop" className="block overflow-hidden rounded-xl bg-[#dcefd2]">
        <img src="/images/banner-green.jpg" alt="Air fryer and toaster on a kitchen counter" className="aspect-[1128/834] w-full object-cover transition duration-500 hover:scale-105" />
      </Link>
    </section>
  );
}
