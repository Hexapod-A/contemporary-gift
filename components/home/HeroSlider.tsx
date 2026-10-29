import Link from "next/link";
import { getSite } from "@/lib/settings";

// Hero: photo background, pink script line, big white title, pink "Shop now" button.
export default async function HeroSlider() {
  const site = await getSite();
  return (
    <section aria-label="Welcome" className="relative overflow-hidden bg-[#cfd0cc]">
      <img src="/images/hero.jpg" alt="UK snacks and drinks on a table" className="absolute inset-0 h-full w-full object-cover object-[70%_50%]" fetchPriority="high" />
      <div className="absolute inset-0 bg-black/10" />
      {/* Phones: a soft dark wash behind the text so the title stays readable over the busy photo */}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/35 via-black/15 to-transparent lg:hidden" />
      <div className="relative mx-auto flex min-h-[560px] max-w-site flex-col justify-center px-6 py-14 lg:min-h-[620px] lg:px-4">
        <p className="font-script text-[34px] leading-none text-pink [text-shadow:0_1px_2px_rgba(255,255,255,.6)] lg:text-[56px]">{site.heroScript}</p>
        <h1 className="mt-3 max-w-[330px] font-display text-[32px] font-bold leading-[1.18] text-white [text-shadow:0_0_2px_rgba(0,0,0,.9),0_2px_6px_rgba(0,0,0,.55)] sm:max-w-[520px] lg:max-w-[640px] lg:text-[56px]">
          {site.heroTitle}
        </h1>
        <div className="mt-7">
          <Link href="/shop" className="btn-pink px-8 py-3.5 text-[15px]">Shop now <span aria-hidden>&raquo;</span></Link>
        </div>
      </div>
    </section>
  );
}
