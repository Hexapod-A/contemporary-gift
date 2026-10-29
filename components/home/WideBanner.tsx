import Link from "next/link";
import { getSite } from "@/lib/settings";

// The two offer banners at the bottom of the homepage ("Summer Sale" and "July Offer").
export default async function WideBanner() {
  const site = await getSite();
  return (
    <section aria-label="Offers" className="mx-auto grid max-w-site gap-6 px-4 pb-16 pt-16 lg:grid-cols-2 lg:pb-24 lg:pt-24">
      <Link href="/shop" className="group relative flex min-h-[220px] overflow-hidden rounded-xl bg-[#2a2563]">
        <img src="/images/sale-1.jpg" alt="Supermarket shelves" loading="lazy" className="absolute inset-y-0 right-0 h-full w-[55%] object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-y-0 right-0 w-[55%] bg-gradient-to-r from-[#2a2563] via-[#2a2563]/40 to-transparent" />
        <div className="relative flex flex-col justify-center px-6 py-8 lg:px-10">
          <p className="font-script text-[28px] leading-none text-white/90">{site.sale1Script}</p>
          <h3 className="mt-2 max-w-[190px] text-[24px] font-extrabold leading-tight text-white lg:max-w-[240px] lg:text-[30px]">{site.sale1Title}</h3>
          <span className="link-cta mt-4 w-fit border-white text-white group-hover:border-lime group-hover:text-lime">Shop now <span aria-hidden>&rarr;</span></span>
        </div>
      </Link>
      <Link href="/shop" className="group relative flex min-h-[220px] overflow-hidden rounded-xl bg-[#f4f1ec]">
        <img src="/images/sale-2.jpg" alt="Stack of folded colourful towels" loading="lazy" className="absolute inset-y-0 right-0 h-full w-[50%] object-cover transition duration-500 group-hover:scale-105" />
        <div className="relative flex flex-col justify-center px-6 py-8 lg:px-10">
          <p className="font-script text-[28px] leading-none text-muted">{site.sale2Script}</p>
          <h3 className="mt-2 max-w-[180px] text-[24px] font-extrabold leading-tight text-ink lg:max-w-[230px] lg:text-[30px]">{site.sale2Title}</h3>
          <span className="link-cta mt-4 w-fit">Shop now <span aria-hidden>&rarr;</span></span>
        </div>
      </Link>
    </section>
  );
}
