import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import ContactForm from "@/components/ContactForm";
import { ClockIcon, MailIcon, PinIcon } from "@/components/Icons";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = { title: "Contact Us" };

// Phone, WhatsApp and address come from the admin panel (or lib/site.ts) and only show once they are filled in.
export default async function ContactPage() {
  const site = await getSite();
  const contactLines = [
    site.phone ? { label: "Phone", value: site.phone, href: site.phoneHref || undefined } : null,
    { label: "Email", value: site.email, href: `mailto:${site.email}` },
    site.whatsapp ? { label: "WhatsApp", value: site.whatsappLabel || "Chat with us", href: site.whatsapp } : null,
  ].filter(Boolean) as { label: string; value: string; href?: string }[];

  const card = "rounded-2xl border border-line p-6 text-center sm:p-7";
  const icon = "mx-auto grid h-14 w-14 place-items-center rounded-full bg-pink-cream text-pink";
  const title = "mt-4 text-base font-bold uppercase tracking-wide text-forest sm:text-lg";

  return (
    <>
      <PageBanner title="Contact Us" />
      <section className="mx-auto max-w-site px-4 py-12 lg:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="section-title">WE&rsquo;D LOVE TO HEAR FROM YOU</h2>
          <p className="mt-4 leading-7 text-muted">We&rsquo;re always happy to hear from our customers. Whether you have a question about our products, need help finding a particular item, or want to make an enquiry, our team is here to assist you. Reach out to us and let us help make your shopping experience easier.</p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <div className={card}>
            <span className={icon}><PinIcon className="h-6 w-6" /></span>
            <h3 className={title}>OUR STORE</h3>
            <p className="mt-2 text-sm leading-6 text-muted">Visit us and explore our wide range of quality imported groceries from the US and UK, including beverages, snacks, cereals, dairy products, pantry essentials, and more.</p>
            {site.address && <p className="mt-3 text-sm text-ink"><span className="font-bold">Address:</span> {site.address}, Nigeria</p>}
          </div>
          <div className={card}>
            <span className={icon}><MailIcon className="h-6 w-6" /></span>
            <h3 className={title}>CONTACT INFORMATION</h3>
            <p className="mt-2 text-sm leading-6 text-muted">Have a question or need assistance? Contact us through any of the channels below.</p>
            <ul className="mt-3 space-y-1 text-sm">
              {contactLines.map((l) => (
                <li key={l.label} className="break-words"><span className="font-bold text-ink">{l.label}:</span>{" "}
                  {l.href ? <a href={l.href} className="text-pink hover:underline" {...(l.label === "WhatsApp" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.value}</a> : <span className="text-muted">{l.value}</span>}
                </li>
              ))}
            </ul>
          </div>
          <div className={card}>
            <span className={icon}><ClockIcon className="h-6 w-6" /></span>
            <h3 className={title}>OUR BUSINESS HOURS</h3>
            <ul className="mt-2 space-y-1 text-sm font-semibold text-ink">
              {site.hours.map((h) => <li key={h}>{h}</li>)}
            </ul>
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-2">
          <div>
            <p className="section-sub">Get in touch</p>
            <h2 className="section-title mt-1">Send us a message</h2>
            <ContactForm />
          </div>
          <div className="relative min-h-[320px] overflow-hidden rounded-2xl bg-cream sm:min-h-[360px]">
            <iframe title={site.address ? `Map: ${site.address}` : "Map"} src={site.mapEmbed} className="absolute inset-0 h-full w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
      </section>
    </>
  );
}
