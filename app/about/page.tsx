import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = { title: "About Us" };

const cards = [
  { img: "/images/about-1.jpg", alt: "Ribena and Walkers crisps on a red background", title: "WHO WE ARE", text: "Your trusted destination for quality imported groceries, bringing carefully selected products from leading US and UK brands closer to customers in Nigeria." },
  { img: "/images/about-2.jpg", alt: "Buldak, Shin Ramyun and Maryland Minis on a yellow background", title: "OUR PRODUCTS", text: "From everyday essentials to premium international favorites, explore our selection of beverages, snacks, cereals, dairy, confectionery, pantry products, and much more." },
  { img: "/images/about-3.jpg", alt: "Walkers crisps on a pink background", title: "HOW WE WORK", text: "We source, import, and retail authentic products from the US and UK, ensuring you have convenient access to the brands and products you love, all in one place." },
];

export default async function AboutPage() {
  const site = await getSite();
  return (
    <>
      <PageBanner title="About Us" />
      <section className="mx-auto max-w-site px-4 py-12 lg:py-20">
        <div className="mx-auto grid h-36 w-36 place-items-center rounded-full border border-line bg-white p-5 shadow-card sm:h-44 sm:w-44">
          <img src="/images/logo.png" alt={site.name} className="h-auto w-full" />
        </div>
        <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-6 lg:mt-14 lg:gap-8">
          {cards.map((c) => (
            <article key={c.title} className="text-center">
              <div className="overflow-hidden rounded-2xl">
                <img src={c.img} alt={c.alt} width={900} height={675} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-500 hover:scale-105" />
              </div>
              <h2 className="mt-6 text-xl font-extrabold tracking-wide text-pink lg:text-2xl">{c.title}</h2>
              <p className="mx-auto mt-3 max-w-[380px] text-sm leading-7 text-muted">{c.text}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
