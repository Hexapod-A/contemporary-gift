import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";

export const metadata: Metadata = { title: "FAQs" };

const faqs = [
  { q: "WHERE DO YOUR PRODUCTS COME FROM?", a: "We import a wide range of grocery products from trusted brands and suppliers in the United States and United Kingdom. Our selection includes beverages, snacks, cereals, dairy products, confectionery, pantry essentials, and other popular international grocery items." },
  { q: "ARE YOUR PRODUCTS AUTHENTIC?", a: "Yes. We are committed to providing genuine and authentic products sourced from trusted international brands and suppliers. We carefully select the products we bring into Nigeria to ensure our customers have access to quality imported groceries." },
  { q: "DO YOU SELL PRODUCTS AT RETAIL?", a: "Yes. We sell our products directly to customers at retail. Whether you need a few items for your home or want to stock up on your favorite imported groceries, you can shop from our available selection." },
  { q: "WHAT TYPES OF PRODUCTS DO YOU SELL?", a: "We offer a variety of imported grocery products, including drinks and beverages, snacks, cereals, dairy products, chocolates and confectionery, juices, pantry essentials, and other specialty grocery items. Our product range is regularly updated as new products arrive." },
  { q: "CAN I CHECK IF A PRODUCT IS AVAILABLE BEFORE VISITING?", a: "Yes. If you are looking for a particular product, you can contact us to confirm its availability before visiting our store. Since some imported products may sell out quickly, we recommend checking with us for the latest stock information." },
  { q: "DO YOU OFFER DELIVERY?", a: "We may offer delivery depending on your location and the type of order. Please contact our team with your location and order details so we can provide you with the available delivery options." },
  { q: "HOW OFTEN DO YOU RESTOCK PRODUCTS?", a: "We regularly receive new shipments from our suppliers in the US and UK. Restocking depends on product availability, demand, and incoming shipments. Follow our updates or contact us to find out when your favorite products are back in stock." },
  { q: "HOW CAN I CONTACT YOU?", a: "You can contact us through our phone, WhatsApp, email, or social media channels. Our team will be happy to assist you with product enquiries, availability, orders, and other questions." },
];

export default function FaqPage() {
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
