import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import { getFaqs } from "@/lib/settings";

export const metadata: Metadata = { title: "FAQs" };

export default async function FaqPage() {
  const faqs = await getFaqs();
  return (
    <>
      <PageBanner title="FAQs" />
      <section className="mx-auto max-w-4xl px-4 py-12 lg:py-20">
        <div className="text-center">
          <h2 className="section-title">WELCOME, HOW CAN WE HELP YOU?</h2>
          <p className="mx-auto mt-4 max-w-2xl leading-7 text-muted">Find answers to some of the most common questions about our products, orders, availability, delivery, and shopping experience.</p>
        </div>
        <div className="mt-10 border-t border-line">
          {faqs.map((f, i) => (
            <details key={f.q} open={i === 0} className="group border-b border-line">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-4 py-4 text-left text-[15px] font-bold text-ink transition hover:text-pink sm:text-base [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-ink/70 text-ink transition group-open:border-pink group-open:bg-pink group-open:text-white">
                  <span className="absolute h-[1.5px] w-3 bg-current" />
                  <span className="absolute h-3 w-[1.5px] bg-current transition group-open:scale-y-0" />
                </span>
                <span className="flex-1">{f.q}</span>
              </summary>
              <p className="pb-5 pl-11 text-sm leading-7 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
