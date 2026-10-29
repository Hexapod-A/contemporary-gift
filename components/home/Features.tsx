// "Our Products / Premium Quality": three features left, the basket in the middle, three right
// (icons and colours from the old site's theme). On phones the basket sits on top and the features stack.
const left = [
  { glyph: "\ue01a", color: "#E4D98B", size: 46, title: "IMPORTED FROM THE US & UK", text: "Authentic grocery products sourced from trusted brands across the United States and United Kingdom." },
  { glyph: "\ue052", color: "#E4C28B", size: 46, title: "AUTHENTIC BRANDS", text: "Shop genuine international brands and products, carefully selected for quality and value." },
  { glyph: "\ue020", color: "#A9EBD9", size: 46, title: "WIDE PRODUCT SELECTION", text: "From beverages and snacks to cereals, dairy, pantry essentials and everyday groceries." },
];
const right = [
  { glyph: "\ue09c", color: "#B3CDE3", size: 42, title: "QUALITY ASSURED", text: "We carefully select our products to bring you quality you can trust, every time." },
  { glyph: "\ue01b", color: "#CBB1E7", size: 44, title: "FRESH & WELL-STOCKED", text: "Enjoy a wide range of imported groceries, regularly restocked for your everyday needs." },
  { glyph: "\ue0a4", color: "#E1AFBF", size: 42, title: "CONVENIENT RETAIL SHOPPING", text: "Your favorite US and UK grocery products, conveniently available right here in Nigeria." },
];

type Feature = (typeof left)[number];

function Item({ f, side }: { f: Feature; side: "left" | "right" }) {
  return (
    <li className={`flex flex-col items-center text-center lg:items-center lg:gap-5 ${side === "left" ? "lg:flex-row-reverse lg:text-right" : "lg:flex-row lg:text-left"}`}>
      <span className="relative grid h-[84px] w-[84px] shrink-0 place-items-center" style={{ color: f.color }}>
        <span aria-hidden className="absolute inset-0 rounded-full" style={{ background: f.color, WebkitMask: "url(/images/icon-blob.svg) center/contain no-repeat", mask: "url(/images/icon-blob.svg) center/contain no-repeat" }} />
        <i aria-hidden className="ficon relative text-white" style={{ fontSize: f.size }}>{f.glyph}</i>
      </span>
      <div className="mt-5 lg:mt-0">
        <h3 className="text-[15px] font-bold leading-[20px] text-ink">{f.title}</h3>
        <p className="mx-auto mt-1.5 max-w-[280px] text-xs leading-[18px] text-muted lg:mx-0">{f.text}</p>
      </div>
    </li>
  );
}

export default function Features() {
  return (
    <section aria-labelledby="quality-title" className="mx-auto max-w-site px-4 pt-14 text-center lg:pt-20">
      <p className="section-sub">OUR PRODUCTS</p>
      <h2 id="quality-title" className="section-title">PREMIUM QUALITY</h2>
      <div className="mt-8 grid items-center gap-y-10 sm:grid-cols-2 sm:gap-x-6 lg:mt-12 lg:grid-cols-[1fr_minmax(0,440px)_1fr] lg:gap-x-8">
        <img src="/images/quality-basket.webp" alt="Basket of imported groceries" width={944} height={728} loading="lazy" className="mx-auto w-full max-w-[340px] sm:col-span-2 sm:max-w-[400px] lg:order-2 lg:col-span-1 lg:max-w-none" />
        <ul className="contents lg:order-1 lg:grid lg:grid-cols-1 lg:gap-y-12">
          {left.map((f) => <Item key={f.title} f={f} side="left" />)}
        </ul>
        <ul className="contents lg:order-3 lg:grid lg:grid-cols-1 lg:gap-y-12">
          {right.map((f) => <Item key={f.title} f={f} side="right" />)}
        </ul>
      </div>
    </section>
  );
}
